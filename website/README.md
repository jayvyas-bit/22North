# 22° North website

Next.js 16 on Vercel, Supabase for data and sign-in, Razorpay hosted payment links, Resend for email.

## Run locally
```bash
npm ci
cp .env.example .env.local
npm run dev
```
Without Supabase keys the site uses an in-memory order store (not durable). Online payment needs Razorpay keys; cash on delivery works without them.

## Checks
```bash
npx tsc --noEmit      # types (strict)
npm test              # money, security, settings, csv tests
npm run lint:tokens   # design-token ratchet
npm run build
```

## Set up Supabase
1. Create a project. Copy the URL, anon key and service-role key into `.env.local`.
2. In the SQL editor run every file in `supabase/migrations/` **in order, 0001 to 0016**. Re-running is safe.
3. Stock (optional, no row = unlimited): `insert into inventory values ('p1-1-0', 20);` (key = product id, option, 0).
4. Auth > URL configuration: add `<site>/admin` as a redirect URL. Set `ADMIN_EMAILS` to the owner's email.
5. Turn on Supabase backups (Project settings > Database) before taking real orders.

## Razorpay
Create a Payment Link API key (test mode first). Add a webhook to `<site>/api/webhooks/razorpay` for `payment_link.paid`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`. Orders are only marked paid by the signed webhook, never by the browser redirect.

## Scheduled jobs
`vercel.json` runs two daily jobs (the Hobby plan allows daily only):
- `/api/cron/reconcile` 03:00 UTC: releases stock held by unpaid online orders. Checkout also does this itself.
- `/api/cron/reminders` 11:00 UTC: one cart reminder per abandoned cart, and deletes saved carts older than 3 days.

Set `CRON_SECRET`; Vercel sends it as a Bearer token.

## Deploy
Push to the production branch. Preview deploys must be promoted; changed environment variables need a redeploy.

## Before launch
- Fill the business details in `.env.example` (legal pages and invoices read them).
- Verify the sending domain in Resend and set `EMAIL_FROM`.
- Switch Razorpay to live keys and repeat a real test order.
- Have an accountant confirm HSN codes and the GST rate.
