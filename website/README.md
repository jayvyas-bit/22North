# 22° North website

Next.js 16 on Cloudflare Workers (free plan, via OpenNext), Supabase for data and sign-in, Razorpay hosted payment links.

## Run locally
```bash
nvm use            # Node 22.23.5 (wrangler needs >= 22.15)
npm ci
cp .env.example .env.local
npm run dev
```
Without Supabase keys the site uses an in-memory order store (not durable). Online payment needs Razorpay keys; cash on delivery works without them.

## Set up Supabase (free)
1. Create a project. Copy the URL, anon key and service-role key into `.env.local`.
2. SQL editor: run `supabase/migrations/0001_init.sql`.
3. Stock (optional, no row = unlimited): `insert into inventory values ('p1-1-0', 20);` (key = product id, option, 0).
4. Auth > URL configuration: add `<site>/admin` as a redirect URL. Set `ADMIN_EMAILS` to the owner's email.
5. Free projects pause after inactivity: call `/api/cron/reconcile` on a schedule (below), which also touches the database.

## Razorpay
Create a Payment Link API key (test mode first). Add a webhook to `<site>/api/webhooks/razorpay` for `payment_link.paid`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`. Orders are only marked paid by the signed webhook, never by the browser redirect.

## Scheduling
Every 10 minutes: `POST /api/cron/reconcile` with `Authorization: Bearer $CRON_SECRET` (releases stock held by unpaid online orders). A free option is a GitHub Actions cron or a Cloudflare Cron Trigger.

## Deploy
```bash
npm run cf:build && npm run cf:deploy
```
Set secrets with `npx wrangler secret put <NAME>` for every key in `.env.example`.

## Before launch
- Legal copy in `src/site/info-pages.ts` is marked DRAFT.
- Shipping (₹49) and COD fee (₹40) in `src/server/pricing.ts` and the checkout summary are placeholders.
- Confirm with Cloudflare support that a hosted-redirect checkout fits their terms.
- Real prices in `src/site/product-data.ts`.
