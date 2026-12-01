import "server-only";

/**
 * Telegram bot credentials from CMS (`epos_telegram_settings`),
 * encrypted with MESSAGING_SECRETS_KEY. Env is one-shot import / fallback only.
 */

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasSupabaseAdminConfig } from "@/lib/supabase/env";
import {
  decryptJson,
  encryptJson,
  hasMessagingSecretsKey,
  last4,
  maskSecret,
} from "@/lib/crypto/secrets";

const CACHE_TTL_MS = 15_000;

export type TelegramSettingsView = {
  enabled: boolean;
  notifyChatId: string;
  webappUrl: string;
  hasBotToken: boolean;
  botTokenHint: string;
  hasWebhookSecret: boolean;
  webhookSecretHint: string;
  masterKeyOk: boolean;
  source: "cms" | "env" | "none";
  lastTestAt: string | null;
  lastTestOk: boolean | null;
  lastError: string | null;
};

export type TelegramRuntimeConfig = {
  botToken: string;
  webhookSecret: string;
  notifyChatId: string;
  webappUrl: string;
  enabled: boolean;
  source: "cms" | "env";
};

type Row = {
  enabled: boolean;
  notify_chat_id: string;
  webapp_url: string;
  secrets_cipher: string | null;
  secrets_meta: {
    last4?: string;
    webhook_last4?: string;
    updated_at?: string;
    fields?: string[];
  } | null;
  last_test_at: string | null;
  last_test_ok: boolean | null;
  last_error: string | null;
};

type Secrets = {
  bot_token?: string;
  webhook_secret?: string;
};

let cache: { at: number; value: TelegramRuntimeConfig | null } | null = null;

export function invalidateTelegramConfigCache() {
  cache = null;
}

function envFallback(): TelegramRuntimeConfig | null {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
  if (!botToken) return null;
  return {
    botToken,
    webhookSecret: (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").trim(),
    notifyChatId: (process.env.TELEGRAM_CHAT_ID ?? "").trim(),
    webappUrl: (process.env.TELEGRAM_WEBAPP_URL ?? "").trim(),
    enabled: true,
    source: "env",
  };
}

async function loadRow(): Promise<Row | null> {
  if (!hasSupabaseAdminConfig()) return null;
  const client = createSupabaseAdminClient();
  const { data, error } = await client
    .from("epos_telegram_settings")
    .select(
      "enabled, notify_chat_id, webapp_url, secrets_cipher, secrets_meta, last_test_at, last_test_ok, last_error",
    )
    .eq("id", "default")
    .maybeSingle();
  if (error || !data) return null;
  return data as Row;
}

export async function getTelegramRuntimeConfig(): Promise<TelegramRuntimeConfig | null> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.value;
  }

  await maybeImportTelegramFromEnv();

  let value: TelegramRuntimeConfig | null = null;
  let cmsRow: Row | null = null;
  if (hasSupabaseAdminConfig() && hasMessagingSecretsKey()) {
    try {
      cmsRow = await loadRow();
      if (cmsRow?.secrets_cipher) {
        const secrets = decryptJson<Secrets>(cmsRow.secrets_cipher);
        const botToken = (secrets.bot_token ?? "").trim();
        if (botToken) {
          if (cmsRow.enabled) {
            value = {
              botToken,
              webhookSecret: (secrets.webhook_secret ?? "").trim(),
              notifyChatId: (cmsRow.notify_chat_id ?? "").trim(),
              webappUrl: (cmsRow.webapp_url ?? "").trim(),
              enabled: true,
              source: "cms",
            };
          } else {
            // Explicitly disabled in CMS — do not fall back to env.
            value = null;
            cache = { at: Date.now(), value: null };
            return null;
          }
        }
      }
    } catch {
      // fall through to env
    }
  }

  if (!value) value = envFallback();

  cache = { at: Date.now(), value };
  return value;
}

export async function getTelegramSettingsView(): Promise<TelegramSettingsView> {
  const masterKeyOk = hasMessagingSecretsKey();
  const empty: TelegramSettingsView = {
    enabled: false,
    notifyChatId: "",
    webappUrl: "",
    hasBotToken: false,
    botTokenHint: maskSecret(""),
    hasWebhookSecret: false,
    webhookSecretHint: maskSecret(""),
    masterKeyOk,
    source: "none",
    lastTestAt: null,
    lastTestOk: null,
    lastError: null,
  };

  const runtime = await getTelegramRuntimeConfig();
  const row = await loadRow();

  if (row) {
    const meta = (row.secrets_meta ?? {}) as NonNullable<Row["secrets_meta"]>;
    let hasBotToken = Boolean(meta.last4) || Boolean(runtime?.botToken);
    let hasWebhookSecret = Boolean(meta.webhook_last4);
    if (row.secrets_cipher && hasMessagingSecretsKey()) {
      try {
        const secrets = decryptJson<Secrets>(row.secrets_cipher);
        hasBotToken = Boolean((secrets.bot_token ?? "").trim());
        hasWebhookSecret = Boolean((secrets.webhook_secret ?? "").trim());
      } catch {
        // keep meta hints
      }
    }
    return {
      enabled: row.enabled,
      notifyChatId: (row.notify_chat_id ?? "").trim() || runtime?.notifyChatId || "",
      webappUrl: (row.webapp_url ?? "").trim() || runtime?.webappUrl || "",
      hasBotToken,
      botTokenHint: meta.last4 ? `••••${meta.last4}` : maskSecret(runtime?.botToken),
      hasWebhookSecret,
      webhookSecretHint: meta.webhook_last4
        ? `••••${meta.webhook_last4}`
        : maskSecret(runtime?.webhookSecret),
      masterKeyOk,
      source: runtime?.source ?? (hasBotToken ? "cms" : "none"),
      lastTestAt: row.last_test_at,
      lastTestOk: row.last_test_ok,
      lastError: row.last_error,
    };
  }

  if (runtime) {
    return {
      ...empty,
      enabled: true,
      notifyChatId: runtime.notifyChatId,
      webappUrl: runtime.webappUrl,
      hasBotToken: true,
      botTokenHint: maskSecret(runtime.botToken),
      hasWebhookSecret: Boolean(runtime.webhookSecret),
      webhookSecretHint: maskSecret(runtime.webhookSecret),
      source: runtime.source,
    };
  }

  return empty;
}

export async function saveTelegramSettings(params: {
  enabled: boolean;
  notifyChatId: string;
  webappUrl?: string | null;
  /** Leave blank to keep existing */
  botToken?: string | null;
  /** Leave blank to keep existing */
  webhookSecret?: string | null;
}): Promise<void> {
  if (!hasMessagingSecretsKey()) {
    throw new Error("Master encryption key is not set");
  }

  const client = createSupabaseAdminClient();
  const { data: existing } = await client
    .from("epos_telegram_settings")
    .select("secrets_cipher, secrets_meta")
    .eq("id", "default")
    .maybeSingle();

  let secrets_cipher = (existing?.secrets_cipher as string | null) ?? null;
  let secrets_meta =
    (existing?.secrets_meta as Record<string, unknown> | null) ?? {};

  const prev = secrets_cipher
    ? decryptJson<Secrets>(secrets_cipher)
    : {};
  let merged: Secrets = { ...prev };
  let changed = false;

  const incomingToken = (params.botToken ?? "").trim();
  if (incomingToken) {
    merged = { ...merged, bot_token: incomingToken };
    changed = true;
  }

  const incomingWebhook = (params.webhookSecret ?? "").trim();
  if (incomingWebhook) {
    merged = { ...merged, webhook_secret: incomingWebhook };
    changed = true;
  }

  if (changed || !secrets_cipher) {
    if (!(merged.bot_token ?? "").trim() && incomingToken === "") {
      // keep previous ciphertext if no token change and no existing merge path
    }
    if ((merged.bot_token ?? "").trim() || (merged.webhook_secret ?? "").trim()) {
      secrets_cipher = encryptJson(merged);
      secrets_meta = {
        ...secrets_meta,
        last4: merged.bot_token ? last4(merged.bot_token) : secrets_meta.last4,
        webhook_last4: merged.webhook_secret
          ? last4(merged.webhook_secret)
          : secrets_meta.webhook_last4,
        updated_at: new Date().toISOString(),
        fields: Object.keys(merged),
      };
    }
  }

  const { error } = await client.from("epos_telegram_settings").upsert(
    {
      id: "default",
      enabled: params.enabled,
      notify_chat_id: params.notifyChatId.trim(),
      webapp_url: (params.webappUrl ?? "").trim(),
      secrets_cipher,
      secrets_meta,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) throw new Error(error.message);
  invalidateTelegramConfigCache();
}

export async function markTelegramTest(
  ok: boolean,
  errorMsg?: string,
): Promise<void> {
  if (!hasSupabaseAdminConfig()) return;
  const client = createSupabaseAdminClient();
  await client
    .from("epos_telegram_settings")
    .update({
      last_test_at: new Date().toISOString(),
      last_test_ok: ok,
      last_error: ok ? null : (errorMsg ?? "test_failed"),
    })
    .eq("id", "default");
}

/** Import from env once if CMS has no bot token yet. */
export async function maybeImportTelegramFromEnv(): Promise<void> {
  if (!hasMessagingSecretsKey() || !hasSupabaseAdminConfig()) return;

  const client = createSupabaseAdminClient();
  const { data } = await client
    .from("epos_telegram_settings")
    .select("secrets_cipher, notify_chat_id, webapp_url, enabled")
    .eq("id", "default")
    .maybeSingle();

  let hasToken = false;
  if (data?.secrets_cipher) {
    try {
      const secrets = decryptJson<Secrets>(data.secrets_cipher);
      hasToken = Boolean((secrets.bot_token ?? "").trim());
    } catch {
      hasToken = false;
    }
  }
  if (hasToken) return;

  const botToken = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
  if (!botToken) return;

  await saveTelegramSettings({
    enabled: true,
    notifyChatId:
      (data?.notify_chat_id ?? "").trim() ||
      (process.env.TELEGRAM_CHAT_ID ?? "").trim(),
    webappUrl:
      (data?.webapp_url ?? "").trim() ||
      (process.env.TELEGRAM_WEBAPP_URL ?? "").trim(),
    botToken,
    webhookSecret: (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").trim() || null,
  });
}
