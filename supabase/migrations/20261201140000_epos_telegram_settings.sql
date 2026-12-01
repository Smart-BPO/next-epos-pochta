-- Telegram bot credentials in CMS (encrypted), not Hostinger env.
-- Mirror of epos_fcargo_settings / epos_messaging_providers: service_role only.

create table if not exists public.epos_telegram_settings (
  id text primary key default 'default' check (id = 'default'),
  enabled boolean not null default false,
  notify_chat_id text not null default '',
  webapp_url text not null default '',
  secrets_cipher text,
  secrets_meta jsonb not null default '{}'::jsonb,
  last_test_at timestamptz,
  last_test_ok boolean,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists epos_telegram_settings_updated_at on public.epos_telegram_settings;
create trigger epos_telegram_settings_updated_at
before update on public.epos_telegram_settings
for each row execute function private.set_updated_at();

insert into public.epos_telegram_settings (id, enabled)
values ('default', false)
on conflict (id) do nothing;

alter table public.epos_telegram_settings enable row level security;

-- No authenticated policies — Next uses service role only (ciphertext).
revoke all on table public.epos_telegram_settings from anon, authenticated;
grant all on table public.epos_telegram_settings to service_role;
