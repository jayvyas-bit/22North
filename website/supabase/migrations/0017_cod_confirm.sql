-- COD orders are confirmed with the customer (phone or WhatsApp) before they are shipped.
alter table orders add column if not exists cod_confirmed_at timestamptz;
