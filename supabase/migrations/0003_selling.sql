-- A selling price on the product (before GST).
alter table public.product add column if not exists sell_price numeric(14,2);
