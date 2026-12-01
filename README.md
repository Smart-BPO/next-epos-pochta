# EPOS POCHTA — корпоративный сайт

Публичный сайт и кабинет курьерской компании EPOS POCHTA на Next.js 16.

## Стек

- Next.js 16 (App Router, SSR)
- React 19 + TypeScript
- Tailwind CSS v4
- Supabase (CMS / CRM mirror) + FCargo Client API (источник заказов)
- Локали: **UZ** (без префикса), **RU** (`/ru/`), **ZH** (`/zh/`)

## Что есть

- Корпоративный сайт (услуги, калькулятор, трекинг, новости, контакты)
- Dashboard CMS / CRM (`/dashboard`) — лиды, FCargo, Telegram, messaging
- Кабинет (`/cabinet`) и Telegram Mini App (`/webapp`) — OTP-линк, свои отправления
- Создание заказов в FCargo: калькулятор→lead, cabinet, Mini App
- Estimate через FCargo pricing (не оферта)

## Секреты

Максимум в **CMS Supabase** (шифрование `MESSAGING_SECRETS_KEY`):

- FCargo: `/dashboard/settings/fcargo/`
- Telegram: `/dashboard/settings/telegram/`
- Messaging providers: `/dashboard/messaging/providers/`

На Hostinger оставьте только bootstrap: Supabase URL/keys + `MESSAGING_SECRETS_KEY` (+ опционально `CMS_BOOTSTRAP_SECRET`).

## Заказы (ops)

1. FCargo в CMS — enabled, tenant, API key, webhook secret
2. Telegram в CMS — bot token (+ private staff chat id)
3. Hostinger — `MESSAGING_SECRETS_KEY` + Supabase keys
4. **SMS не используем**

Проверка: `npm run smoke -- https://epos-pochta.uz`

Подробности для агентов: [AGENTS.md](AGENTS.md).

## Запуск

```bash
npm install
cp .env.example .env.local
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Скрипты

- `npm run dev` — разработка
- `npm run build` / `npm start` — production
- `npm run typecheck` — проверка типов
- `npm run lint` — ESLint
- `npm run smoke` — smoke против локала или URL
- `npm run check:boundaries` — границы dashboard / cabinet
