"use client";

import { useActionState } from "react";
import { useDashT } from "@/components/dashboard/DashLocaleProvider";
import type { TelegramSettingsView } from "@/lib/telegram/settings";
import type { TelegramActionState } from "./actions";
import {
  deleteTelegramWebhookAction,
  refreshTelegramWebhookAction,
  saveTelegramSecretsAction,
  sendTelegramTestAction,
  setTelegramWebAppMenuAction,
  setTelegramWebhookAction,
} from "./actions";
import {
  dashBtnPrimary,
  dashBtnSecondary,
  dashCardPad,
  dashInput,
  dashSectionTitle,
} from "@/styles/dashboard";

function ActionResult({ state }: { state: TelegramActionState | null }) {
  if (!state) return null;
  if (state.error) {
    return (
      <p className="m-0 rounded-xl bg-primary-soft px-3 py-2.5 text-sm text-primary">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p className="m-0 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
        {state.message}
      </p>
    );
  }
  return null;
}

export function TelegramWebhookForms({
  defaultWebhookUrl,
  defaultWebAppUrl,
  isOwner,
  settings,
}: {
  defaultWebhookUrl: string;
  defaultWebAppUrl: string;
  isOwner: boolean;
  settings: TelegramSettingsView;
}) {
  const t = useDashT().telegram;
  const [saveState, saveAction, savePending] = useActionState(
    saveTelegramSecretsAction,
    null,
  );
  const [setState, setAction, setPending] = useActionState(
    setTelegramWebhookAction,
    null,
  );
  const [delState, delAction, delPending] = useActionState(
    deleteTelegramWebhookAction,
    null,
  );
  const [refreshState, refreshAction, refreshPending] = useActionState(
    refreshTelegramWebhookAction,
    null,
  );
  const [testState, testAction, testPending] = useActionState(
    sendTelegramTestAction,
    null,
  );
  const [menuState, menuAction, menuPending] = useActionState(
    setTelegramWebAppMenuAction,
    null,
  );

  const busy =
    savePending ||
    setPending ||
    delPending ||
    refreshPending ||
    testPending ||
    menuPending;

  const hasToken = settings.hasBotToken;

  return (
    <div className="grid max-w-3xl gap-4">
      <ActionResult state={saveState} />
      <ActionResult state={setState} />
      <ActionResult state={delState} />
      <ActionResult state={refreshState} />
      <ActionResult state={testState} />
      <ActionResult state={menuState} />

      {isOwner ? (
        <form action={saveAction} className={`${dashCardPad} grid gap-3`}>
          <h2 className={dashSectionTitle}>{t.secretsTitle}</h2>
          <p className="m-0 text-sm text-black/45">{t.secretsLead}</p>
          {!settings.masterKeyOk ? (
            <p className="m-0 rounded-xl bg-primary-soft px-3 py-2.5 text-sm text-primary">
              {t.masterKeyMissing}
            </p>
          ) : null}
          <label className="flex items-center gap-2 text-sm font-normal normal-case text-black/65">
            <input
              name="enabled"
              type="checkbox"
              defaultChecked={settings.enabled || settings.hasBotToken}
              disabled={busy || !settings.masterKeyOk}
              className="size-4 rounded border-black/20"
            />
            {t.enabledLabel}
          </label>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-black/40">
            {t.tokenLabel}
            <input
              name="bot_token"
              type="password"
              disabled={busy || !settings.masterKeyOk}
              className={`${dashInput} font-normal normal-case`}
              placeholder={
                settings.hasBotToken
                  ? t.tokenPlaceholderKeep.replace(
                      "{hint}",
                      settings.botTokenHint,
                    )
                  : t.tokenPlaceholderNew
              }
              autoComplete="new-password"
            />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-black/40">
            {t.chatLabel}
            <input
              name="notify_chat_id"
              defaultValue={settings.notifyChatId}
              disabled={busy || !settings.masterKeyOk}
              className={`${dashInput} font-normal normal-case`}
              placeholder={t.chatPlaceholder}
            />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-black/40">
            {t.secretLabel}
            <input
              name="webhook_secret"
              type="password"
              disabled={busy || !settings.masterKeyOk}
              className={`${dashInput} font-normal normal-case`}
              placeholder={
                settings.hasWebhookSecret
                  ? t.secretPlaceholderKeep.replace(
                      "{hint}",
                      settings.webhookSecretHint,
                    )
                  : t.secretPlaceholderNew
              }
              autoComplete="new-password"
            />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-black/40">
            {t.webappUrl}
            <input
              name="webapp_url"
              defaultValue={settings.webappUrl || defaultWebAppUrl}
              disabled={busy || !settings.masterKeyOk}
              className={`${dashInput} font-normal normal-case`}
            />
          </label>
          <button
            type="submit"
            disabled={busy || !settings.masterKeyOk}
            className={`${dashBtnPrimary} w-fit disabled:opacity-60`}
          >
            {savePending ? t.secretsSaving : t.secretsSave}
          </button>
        </form>
      ) : null}

      {hasToken && isOwner ? (
        <form action={menuAction} className={`${dashCardPad} grid gap-3`}>
          <h2 className={dashSectionTitle}>{t.menuTitle}</h2>
          <p className="m-0 text-sm text-black/45">{t.menuLead}</p>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-black/40">
            {t.webappUrl}
            <input
              name="webapp_url"
              defaultValue={defaultWebAppUrl}
              disabled={busy}
              className={`${dashInput} font-normal normal-case`}
            />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-black/40">
            {t.buttonText}
            <input
              name="button_text"
              defaultValue="EPOS"
              maxLength={16}
              disabled={busy}
              className={`${dashInput} font-normal normal-case`}
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className={`${dashBtnPrimary} w-fit disabled:opacity-60`}
          >
            {menuPending ? t.menuSubmitting : t.menuSubmit}
          </button>
        </form>
      ) : null}

      {hasToken && isOwner ? (
        <form action={setAction} className={`${dashCardPad} grid gap-3`}>
          <h2 className={dashSectionTitle}>{t.connectTitle}</h2>
          <p className="m-0 text-sm text-black/45">{t.connectLead}</p>
          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-black/40">
            {t.serviceUrl}
            <input
              name="webhook_url"
              defaultValue={defaultWebhookUrl}
              disabled={busy}
              className={`${dashInput} font-normal normal-case`}
            />
          </label>
          <label className="flex items-center gap-2 text-sm font-normal normal-case text-black/65">
            <input
              name="drop_pending"
              type="checkbox"
              defaultChecked
              disabled={busy}
              className="size-4 rounded border-black/20"
            />
            {t.dropPending}
          </label>
          <button
            type="submit"
            disabled={busy}
            className={`${dashBtnPrimary} w-fit disabled:opacity-60`}
          >
            {setPending ? t.connectSubmitting : t.connectSubmit}
          </button>
        </form>
      ) : hasToken ? (
        <p className={`${dashCardPad} text-sm text-black/55`}>{t.ownerOnlyHint}</p>
      ) : (
        <p className={`${dashCardPad} text-sm text-black/55`}>{t.needTokenHint}</p>
      )}

      {hasToken ? (
        <div className="flex flex-wrap gap-2">
          <form action={refreshAction}>
            <button
              type="submit"
              disabled={busy}
              className={`${dashBtnSecondary} disabled:opacity-60`}
            >
              {refreshPending ? t.deleting : t.refreshStatus}
            </button>
          </form>
          <form action={testAction}>
            <button
              type="submit"
              disabled={busy}
              className={`${dashBtnSecondary} disabled:opacity-60`}
            >
              {testPending ? t.deleting : t.sendTest}
            </button>
          </form>
          {isOwner ? (
            <form action={delAction}>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-black/55 transition hover:bg-black/[0.03] disabled:opacity-60"
              >
                {delPending ? t.deleting : t.deleteConnection}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
