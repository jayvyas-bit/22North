-- 22 North: orders, stock, payment events. Run in the Supabase SQL editor (or `supabase db push`).
-- All access is from the server with the service-role key. RLS is on with no policies, so the public (anon) key can read nothing.

create table if not exists public.orders (
  id text primary key,
  idempotency_key uuid not null unique,
  status text not null check (status in ('awaiting_payment','placed','paid','packed','shipped','delivered','cancelled','refunded')),
  method text not null check (method in ('online','cod')),
  email text not null,
  phone text not null,
  ship_name text not null,
  ship_line1 text not null,
  ship_line2 text not null default '',
  ship_city text not null,
  ship_state text not null,
  ship_pincode text not null,
  subtotal_paise integer not null check (subtotal_paise >= 0),
  shipping_paise integer not null check (shipping_paise >= 0),
  cod_fee_paise integer not null check (cod_fee_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  payment_ref text,            -- provider payment-link / payment id
  tracking_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_email_idx on public.orders (lower(email));
create index if not exists orders_status_idx on public.orders (status, created_at);

create table if not exists public.order_lines (
  order_id text not null references public.orders(id) on delete cascade,
  line_key text not null,       -- e.g. p1-1-0 (product, option)
  product_id text not null,
  name text not null,
  option text not null,
  qty integer not null check (qty between 1 and 20),
  unit_paise integer not null check (unit_paise >= 0),
  primary key (order_id, line_key)
);

-- Stock per product option. A product/option with no row here is treated as unlimited (made to order).
create table if not exists public.inventory (
  line_key text primary key,
  on_hand integer not null check (on_hand >= 0)
);

-- Every provider webhook event, once. The primary key is what makes redelivery harmless.
create table if not exists public.payment_events (
  event_id text primary key,
  type text not null,
  order_id text,
  received_at timestamptz not null default now()
);

alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.inventory enable row level security;
alter table public.payment_events enable row level security;

-- Atomic order placement: checks stock, takes it, writes the order. Same idempotency key returns the same order.
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  existing public.orders;
  line jsonb;
  inv public.inventory;
  new_id text;
begin
  select * into existing from public.orders where idempotency_key = (p->>'idempotency_key')::uuid;
  if found then return jsonb_build_object('id', existing.id, 'status', existing.status, 'replay', true); end if;

  for line in select * from jsonb_array_elements(p->'lines') loop
    select * into inv from public.inventory where line_key = line->>'line_key' for update;
    if found then
      if inv.on_hand < (line->>'qty')::int then
        return jsonb_build_object('error', 'out_of_stock', 'line_key', line->>'line_key');
      end if;
      update public.inventory set on_hand = on_hand - (line->>'qty')::int where line_key = inv.line_key;
    end if;
  end loop;

  new_id := '22N-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.orders (id, idempotency_key, status, method, email, phone, ship_name, ship_line1, ship_line2, ship_city, ship_state, ship_pincode,
                             subtotal_paise, shipping_paise, cod_fee_paise, total_paise)
  values (new_id, (p->>'idempotency_key')::uuid, p->>'status', p->>'method', p->>'email', p->>'phone', p->>'name', p->>'line1', coalesce(p->>'line2',''),
          p->>'city', p->>'state', p->>'pincode', (p->>'subtotal_paise')::int, (p->>'shipping_paise')::int, (p->>'cod_fee_paise')::int, (p->>'total_paise')::int);
  insert into public.order_lines (order_id, line_key, product_id, name, option, qty, unit_paise)
  select new_id, l->>'line_key', l->>'product_id', l->>'name', l->>'option', (l->>'qty')::int, (l->>'unit_paise')::int
  from jsonb_array_elements(p->'lines') l;
  return jsonb_build_object('id', new_id, 'status', p->>'status', 'replay', false);
end $$;

-- Put stock back when an unpaid order is cancelled or expires.
create or replace function public.cancel_order(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.status not in ('awaiting_payment','placed') then return; end if;
  update public.inventory i set on_hand = i.on_hand + l.qty from public.order_lines l where l.order_id = p_id and l.line_key = i.line_key;
  update public.orders set status = 'cancelled', updated_at = now() where id = p_id;
end $$;

revoke all on function public.place_order(jsonb), public.cancel_order(text) from public, anon, authenticated;
