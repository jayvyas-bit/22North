-- Set when the shop asks a customer to fix or complete the delivery address; cleared when they save a new one.
alter table public.orders add column if not exists address_requested_at timestamptz;
