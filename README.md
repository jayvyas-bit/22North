# Brand operations app

Internal app for the partners: stock, making, selling, costs, partners and capital. React, TypeScript, Vite, Tailwind, Supabase.

## Run the demo (no backend)

```bash
npm install
npm run dev
```

With no `.env.local` the app runs as a clickable demo. Nothing is saved and there is no sign-in.

## Turn on the real backend

1. Create a free project at supabase.com. Pick the Mumbai region (`ap-south-1`).
2. Open **SQL Editor**, paste the contents of `supabase/migrations/0001_core.sql`, and run it once.
3. **Project Settings > API**: copy the Project URL and the `anon` public key.
4. Copy `.env.example` to `.env.local` and paste both values.
5. **Authentication > Providers > Email**: keep email sign-in on. Turn "Confirm email" off while setting up, then on again.
6. **Authentication > URL Configuration**: set the Site URL to your hosted address (or `http://localhost:5173` while testing).
7. Run `npm run dev`. The first account created becomes the founder. Everyone else must be invited first (their email goes into the `invite` table), then they use "Create an account".

## What the database enforces

- Only invited emails can sign up. The first user is the founder.
- Every table is private to signed-in, active partners (row level security).
- Stock is an append-only movement table. Edits and deletes are blocked, and stock cannot go below zero.
- The partner money ledger and the audit log are append-only.
- Issued invoices cannot be edited or deleted. Numbers come from a gap-free series function.
- Money is `numeric(14,2)`, quantities `numeric(14,3)`.

## Status

Done: schema, sign-in gate, invite-only sign-up. Not yet connected: the screens still show demo content. Next is wiring each screen to its table, starting with places, items and receiving stock.
