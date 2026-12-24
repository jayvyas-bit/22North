-- Email results: how many emails of each kind went out, how many people came back from them, and which orders followed.
-- Safe to run more than once. Nothing here touches the orders table, so an order can never fail because of it.
create table if not exists public.email_events (
  id bigint generated always as identity primary key,
  campaign text not null,                       -- e.g. 'refill', 'winback', 'order-shipped'
  kind text not null check (kind in ('sent','visit')),
  at timestamptz not null default now()
);
create index if not exists email_events_idx on public.email_events (campaign, kind, at);
alter table public.email_events enable row level security; -- server-side only, no policies

-- One row per order that came from an email (a visit from it in the last 7 days). The order is what carries the revenue.
create table if not exists public.email_orders (
  order_id text primary key references public.orders(id) on delete cascade,
  campaign text not null,
  at timestamptz not null default now()
);
create index if not exists email_orders_idx on public.email_orders (campaign, at);
alter table public.email_orders enable row level security;
