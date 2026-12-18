-- Audit fixes: atomic checkout (stock + coupon + gift card in one step), atomic payment marking, honest cancels,
-- safe refund counter, locked-down helper functions. Safe to run more than once.

-- 1. place_order: also redeems the coupon / spends the gift card inside the same transaction, so a failure rolls everything back.
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  existing public.orders;
  line jsonb;
  inv public.inventory;
  new_id text;
  kind text := p->>'coupon_kind';
  code text := nullif(p->>'coupon_code', '');
  disc int := coalesce((p->>'discount_paise')::int, 0);
  n int;
begin
  select * into existing from public.orders where idempotency_key = (p->>'idempotency_key')::uuid;
  if found then return jsonb_build_object('id', existing.id, 'status', existing.status, 'replay', true, 'total_paise', existing.total_paise); end if;

  if code is not null and disc > 0 then
    if kind = 'gift' then
      update gift_cards set balance_paise = balance_paise - disc
       where gift_cards.code = place_order.code and active and balance_paise >= disc and (expires_at is null or expires_at > now());
    else
      update coupons set used = used + 1
       where coupons.code = place_order.code and active and (max_uses is null or used < max_uses) and (expires_at is null or expires_at > now());
    end if;
    get diagnostics n = row_count;
    if n <> 1 then return jsonb_build_object('error', 'coupon_invalid'); end if;
  end if;

  -- Lock stock rows in a fixed order so two checkouts with the same items can never deadlock.
  for line in select l from jsonb_array_elements(p->'lines') l order by l->>'line_key' loop
    select * into inv from public.inventory where line_key = line->>'line_key' for update;
    if found then
      if inv.on_hand < (line->>'qty')::int then
        raise exception 'out_of_stock:%', line->>'line_key' using errcode = 'P0001';
      end if;
      update public.inventory set on_hand = on_hand - (line->>'qty')::int where line_key = inv.line_key;
    end if;
  end loop;

  new_id := '22N-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.orders (id, idempotency_key, status, method, email, phone, ship_name, ship_line1, ship_line2, ship_city, ship_state, ship_pincode,
                             subtotal_paise, shipping_paise, cod_fee_paise, total_paise, discount_paise, coupon_code, whatsapp_optin)
  values (new_id, (p->>'idempotency_key')::uuid, p->>'status', p->>'method', p->>'email', p->>'phone', p->>'name', p->>'line1', coalesce(p->>'line2',''),
          p->>'city', p->>'state', p->>'pincode', (p->>'subtotal_paise')::int, (p->>'shipping_paise')::int, (p->>'cod_fee_paise')::int, (p->>'total_paise')::int,
          disc, code, coalesce((p->>'whatsapp')::boolean, false));
  insert into public.order_lines (order_id, line_key, product_id, name, option, qty, unit_paise)
  select new_id, l->>'line_key', l->>'product_id', l->>'name', l->>'option', (l->>'qty')::int, (l->>'unit_paise')::int
  from jsonb_array_elements(p->'lines') l;
  return jsonb_build_object('id', new_id, 'status', p->>'status', 'replay', false, 'total_paise', (p->>'total_paise')::int);
exception when sqlstate 'P0001' then
  -- the whole transaction (coupon, gift card, stock) is undone; report which line ran out
  return jsonb_build_object('error', 'out_of_stock', 'line_key', split_part(sqlerrm, ':', 2));
end $$;

-- 2. cancel_order: now also works on paid / packed orders (admin cancels), gives back stock, gift balance and the coupon use.
drop function if exists public.cancel_order(text);
create function public.cancel_order(p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.status not in ('awaiting_payment','placed','paid','packed') then return false; end if;
  update public.inventory i set on_hand = i.on_hand + l.qty from public.order_lines l where l.order_id = p_id and l.line_key = i.line_key;
  update public.orders set status = 'cancelled', updated_at = now() where id = p_id;
  if o.coupon_code is not null and o.discount_paise > 0 then
    if exists (select 1 from public.coupons where code = o.coupon_code) then
      update public.coupons set used = greatest(used - 1, 0) where code = o.coupon_code;
    else
      perform public.restore_gift_card(o.coupon_code, o.discount_paise);
    end if;
  end if;
  return true;
end $$;

-- 3. mark_paid: records the event and flips the order in ONE transaction.
--    Returns 'duplicate' | 'unknown_order' | 'paid' | 'already_paid' | 'late_paid' (order had been cancelled; stock re-taken) | 'late_refund' (cancelled and stock is gone: refund the buyer).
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
    if o.coupon_code is not null and o.discount_paise > 0 then
      if exists (select 1 from public.coupons where code = o.coupon_code) then update public.coupons set used = used + 1 where code = o.coupon_code;
      else update public.gift_cards set balance_paise = greatest(balance_paise - o.discount_paise, 0) where code = o.coupon_code; end if;
    end if;
    return 'late_paid';
  end if;
  return 'already_paid';
end $$;

-- 4. Refund counter: reserve an amount atomically (never above what was paid). Pass a negative number to release a reservation.
create or replace function public.add_refund(p_id text, p_paise integer) returns integer
language plpgsql security definer set search_path = public as $$
declare r int;
begin
  update public.orders set refunded_paise = refunded_paise + p_paise
   where id = p_id and refunded_paise + p_paise between 0 and total_paise returning refunded_paise into r;
  return r; -- null when it would exceed the order total
end $$;

-- 5. Rate limiter: serialised per key (no overshoot), cheap clean-up, index for it.
create index if not exists rate_hits_at on public.rate_hits (at);
create or replace function public.rate_hit(p_key text, p_max int, p_secs int) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  if random() < 0.02 then delete from rate_hits where at < now() - interval '1 day'; end if;
  select count(*) into n from rate_hits where key = p_key and at > now() - make_interval(secs => p_secs);
  if n >= p_max then return false; end if;
  insert into rate_hits(key) values (p_key);
  return true;
end $$;

-- 6. These helpers were callable with the public (anon) key. Server only, from now on.
revoke all on function public.redeem_coupon(text), public.assign_invoice(text), public.rate_hit(text, int, int) from public, anon, authenticated;
revoke all on function public.place_order(jsonb), public.cancel_order(text), public.mark_paid(text, text, text, text), public.add_refund(text, integer) from public, anon, authenticated;

-- 7. Tidy: faster case-insensitive email lookups for the account page.
create index if not exists orders_email_lower_idx on public.orders (lower(email));
