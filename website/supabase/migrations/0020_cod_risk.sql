-- COD risk and undelivered / return-to-origin (RTO) handling. Safe to run more than once.
-- delivery_issue: null (fine) | 'ndr' (courier could not deliver) | 'rto_initiated' (coming back) | 'rto_delivered' (back at our warehouse).
alter table orders add column if not exists delivery_issue text;
alter table orders add column if not exists ndr_attempts int not null default 0;
alter table orders add column if not exists ndr_reason text;
alter table orders add column if not exists ndr_last_scan text;       -- last courier scan time counted, so a repeated webhook is not counted twice
alter table orders add column if not exists ndr_contacted_at timestamptz;
alter table orders add column if not exists rto_restocked_at timestamptz;
create index if not exists orders_delivery_issue_idx on orders (delivery_issue) where delivery_issue is not null;
create index if not exists orders_cod_phone_idx on orders (phone) where method = 'cod';

-- Cancels an undelivered shipment and puts the stock back, once. It reuses cancel_order (stock, coupon, gift card, all in one step):
-- a shipped order is first moved back to 'packed' (cancel_order only works before shipping), then cancelled.
-- A second call finds the order already cancelled and does nothing, so stock can never be added twice.
create or replace function public.restock_undelivered(p_id text, p_rto boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare o public.orders; ok boolean;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.rto_restocked_at is not null or o.status not in ('placed','paid','packed','shipped') then return false; end if;
  if o.status = 'shipped' then update public.orders set status = 'packed' where id = p_id; end if;
  ok := public.cancel_order(p_id);
  if ok then
    update public.orders set rto_restocked_at = now(), delivery_issue = case when p_rto then 'rto_delivered' else delivery_issue end, updated_at = now() where id = p_id;
  end if;
  return ok;
end $$;
revoke all on function public.restock_undelivered(text, boolean) from public, anon, authenticated;
grant execute on function public.restock_undelivered(text, boolean) to service_role;
-- The COD rules (blocklist, automatic block after N failed deliveries, value cap, blocked pincodes) are saved in the existing
-- settings table under the key 'cod_risk', so nothing else is needed.
