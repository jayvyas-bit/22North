-- Running total refunded per order, so partial refunds can never add up to more than was paid.
alter table public.orders add column if not exists refunded_paise integer not null default 0 check (refunded_paise >= 0);
