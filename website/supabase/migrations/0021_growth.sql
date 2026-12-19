-- Growth tools: richer discount codes, and a lasting record of abandoned carts for the Carts screen. Safe to run more than once.

-- 1. Discount codes: free shipping, start date, first order only, one use per customer, a cap for percent codes, limited to some products or collections.
alter table public.coupons add column if not exists starts_at timestamptz;
alter table public.coupons add column if not exists first_order_only boolean not null default false;
alter table public.coupons add column if not exists once_per_customer boolean not null default false;
alter table public.coupons add column if not exists max_discount_rupees integer check (max_discount_rupees is null or max_discount_rupees > 0);
alter table public.coupons add column if not exists product_ids text[];   -- e.g. {p1,p3}; null or empty = every product
alter table public.coupons add column if not exists collections text[];   -- collection names; null or empty = every collection
alter table public.coupons drop constraint if exists coupons_kind_check;
alter table public.coupons add constraint coupons_kind_check check (kind in ('percent','flat','shipping'));
alter table public.coupons drop constraint if exists coupons_value_check;
alter table public.coupons add constraint coupons_value_check check (kind = 'shipping' or value > 0);

-- Start date, first-order and one-use-per-customer rules for one code and one email. True = allowed.
create or replace function public.coupon_allowed(p_code text, p_email text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare c public.coupons; e text := lower(coalesce(p_email, ''));
begin
  select * into c from public.coupons where code = p_code;
  if not found then return true; end if;                       -- gift cards and other codes: nothing to check here
  if c.starts_at is not null and c.starts_at > now() then return false; end if;
  if c.first_order_only and e <> '' and exists (select 1 from public.orders where lower(email) = e and status <> 'cancelled') then return false; end if;
  if c.once_per_customer and e <> '' and exists (select 1 from public.orders where lower(email) = e and coupon_code = p_code and status <> 'cancelled') then return false; end if;
  return true;
end $$;

-- Old one-argument version stays exactly as it was. The new one also applies the per-customer rules.
create or replace function public.redeem_coupon(p_code text, p_email text) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.coupon_allowed(p_code, p_email) then return false; end if;
  update coupons set used = used + 1
   where code = p_code and active and (max_uses is null or used < max_uses) and (expires_at is null or expires_at > now());
  get diagnostics n = row_count;
  return n = 1;
end $$;

-- place_order = the 0016 version, plus: the new rules, and free-shipping codes (no money off) also count a use.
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

  if code is not null and (disc > 0 or kind = 'shipping') then
    if kind = 'gift' then
      update gift_cards set balance_paise = balance_paise - disc
       where gift_cards.code = place_order.code and active and balance_paise >= disc and (expires_at is null or expires_at > now());
    else
      if not public.coupon_allowed(code, p->>'email') then return jsonb_build_object('error', 'coupon_invalid'); end if;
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

-- cancel_order = the 0016 version, but a cancelled order with a free-shipping code gives its use back too.
create or replace function public.cancel_order(p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.status not in ('awaiting_payment','placed','paid','packed') then return false; end if;
  update public.inventory i set on_hand = i.on_hand + l.qty from public.order_lines l where l.order_id = p_id and l.line_key = i.line_key;
  update public.orders set status = 'cancelled', updated_at = now() where id = p_id;
  if o.coupon_code is not null then
    if exists (select 1 from public.coupons where code = o.coupon_code and (o.discount_paise > 0 or kind = 'shipping')) then
      update public.coupons set used = greatest(used - 1, 0) where code = o.coupon_code;
    elsif o.discount_paise > 0 and not exists (select 1 from public.coupons where code = o.coupon_code) then
      perform public.restore_gift_card(o.coupon_code, o.discount_paise);
    end if;
  end if;
  return true;
end $$;

revoke all on function public.coupon_allowed(text, text), public.redeem_coupon(text, text) from public, anon, authenticated;
revoke all on function public.place_order(jsonb), public.cancel_order(text) from public, anon, authenticated;
grant execute on function public.place_order(jsonb), public.cancel_order(text), public.coupon_allowed(text, text), public.redeem_coupon(text, text) to service_role;

-- 2. Cart history. abandoned_carts rows disappear when the person orders or after 3 days; this keeps the last cart per email
--    (kept up to date by a trigger, so no app code has to change) so the Carts screen can show what was recovered.
create table if not exists public.cart_history (
  email text primary key check (length(email) <= 120),
  items jsonb not null,
  saved_at timestamptz not null,
  reminded_at timestamptz
);
alter table public.cart_history enable row level security;
create or replace function public.keep_cart_history() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.cart_history (email, items, saved_at, reminded_at) values (new.email, new.items, new.saved_at, new.reminded_at)
  on conflict (email) do update set items = excluded.items, saved_at = excluded.saved_at, reminded_at = excluded.reminded_at;
  return new;
end $$;
drop trigger if exists abandoned_carts_history on public.abandoned_carts;
create trigger abandoned_carts_history after insert or update on public.abandoned_carts for each row execute function public.keep_cart_history();
insert into public.cart_history (email, items, saved_at, reminded_at) select email, items, saved_at, reminded_at from public.abandoned_carts on conflict (email) do nothing;
revoke all on function public.keep_cart_history() from public, anon, authenticated;
