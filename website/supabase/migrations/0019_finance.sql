-- Finance: cost price per product option (for profit reports) and a "cash handed over by the courier" mark on cash-on-delivery orders.
-- Safe to run more than once.

-- What one piece of each product option costs you, in paise. line_key matches inventory / order_lines, for example p1-2-0.
create table if not exists public.product_costs (
  line_key text primary key check (line_key ~ '^p[0-9]+-[0-9]+-0$'),
  cost_paise integer not null check (cost_paise >= 0 and cost_paise <= 100000000),
  updated_at timestamptz not null default now()
);
alter table public.product_costs enable row level security;

-- Set when the courier's COD payout for this order has reached your bank account.
alter table public.orders add column if not exists cod_remitted_at timestamptz;
create index if not exists orders_cod_remit_idx on public.orders (method, status) where cod_remitted_at is null;
