-- Hardening. Safe to run more than once. The shop works without it; it only closes one small gap.
--
-- mark_paid (0016) gave a discount code back its "use" only when the code took money off. Since 0021, a free-delivery code
-- counts a use at checkout and gives it back on cancel_order. If a cancelled order was then paid late (late_paid), the free-delivery
-- use was not counted again, so a code with a use limit could be used once more than allowed. This version counts it, the same way
-- place_order and cancel_order (0021) decide it. Nothing else in the function changes.
create or replace function public.mark_paid(p_event text, p_type text, p_order text, p_ref text) returns text
language plpgsql security definer set search_path = public as $$
declare o public.orders; short boolean := false; r record;
begin
  insert into public.payment_events(event_id, type, order_id) values (p_event, p_type, p_order) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then return 'unknown_order'; end if;
  if o.status = 'awaiting_payment' then
    update public.orders set status = 'paid', payment_ref = p_ref, updated_at = now() where id = p_order;
    return 'paid';
  elsif o.status = 'cancelled' then
    for r in select ol.line_key, ol.qty from public.order_lines ol join public.inventory i on i.line_key = ol.line_key where ol.order_id = p_order loop
      if (select on_hand from public.inventory where line_key = r.line_key) < r.qty then short := true; end if;
    end loop;
    update public.orders set payment_ref = p_ref, updated_at = now() where id = p_order;
    if short then return 'late_refund'; end if;
    update public.inventory i set on_hand = i.on_hand - l.qty from public.order_lines l where l.order_id = p_order and l.line_key = i.line_key;
    update public.orders set status = 'paid' where id = p_order;
    if o.coupon_code is not null then
      if exists (select 1 from public.coupons where code = o.coupon_code and (o.discount_paise > 0 or kind = 'shipping')) then
        update public.coupons set used = used + 1 where code = o.coupon_code;
      elsif o.discount_paise > 0 and not exists (select 1 from public.coupons where code = o.coupon_code) then
        update public.gift_cards set balance_paise = greatest(balance_paise - o.discount_paise, 0) where code = o.coupon_code;
      end if;
    end if;
    return 'late_paid';
  end if;
  return 'already_paid';
end $$;
revoke all on function public.mark_paid(text, text, text, text) from public, anon, authenticated;
grant execute on function public.mark_paid(text, text, text, text) to service_role;
