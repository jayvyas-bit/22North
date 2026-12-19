-- North Stars: a thank-you worth a percentage of what a customer paid for goods, earned when an order is delivered,
-- valid for a fixed number of days, spent on a later order. 1 star = 1 rupee. Server-side only (RLS on, no policies).
create table if not exists public.north_stars (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  order_id text not null unique,
  amount_paise integer not null check (amount_paise > 0),
  remaining_paise integer not null check (remaining_paise >= 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists north_stars_email_idx on public.north_stars (lower(email));
create table if not exists public.star_spends (
  id uuid primary key default gen_random_uuid(),
  star_id uuid not null references public.north_stars(id),
  spend_key uuid not null,
  order_id text,
  paise integer not null check (paise > 0),
  created_at timestamptz not null default now()
);
alter table public.star_spends add column if not exists created_at timestamptz not null default now();
create index if not exists star_spends_key_idx on public.star_spends (spend_key);
create index if not exists star_spends_order_idx on public.star_spends (order_id);
alter table public.north_stars enable row level security;
alter table public.star_spends enable row level security;

-- Credits stars for a delivered order, once. Returns the stars credited (0 if none or already done).
create or replace function public.award_stars(p_order text, p_percent integer, p_days integer) returns integer
language plpgsql security definer set search_path = public as $$
declare o public.orders; amt int;
begin
  select * into o from public.orders where id = p_order;
  if not found or o.status <> 'delivered' then return 0; end if;
  amt := floor(greatest(o.subtotal_paise - coalesce(o.discount_paise, 0), 0) * p_percent / 100.0 / 100) * 100;
  if amt <= 0 then return 0; end if;
  insert into public.north_stars (email, order_id, amount_paise, remaining_paise, expires_at)
  values (lower(o.email), o.id, amt, amt, now() + make_interval(days => p_days)) on conflict (order_id) do nothing;
  return case when found then amt else 0 end;
end $$;

-- Spends up to p_paise from this person's live stars, soonest-to-expire first. Idempotent on p_key. Returns what was taken.
create or replace function public.spend_stars(p_email text, p_paise integer, p_key uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare lot public.north_stars; need int := p_paise; took int; done int;
begin
  select coalesce(sum(paise), 0) into done from public.star_spends where spend_key = p_key;
  if done > 0 then return done; end if;
  if p_paise <= 0 then return 0; end if;
  for lot in select * from public.north_stars where lower(email) = lower(p_email) and remaining_paise > 0 and expires_at > now() order by expires_at, created_at for update loop
    exit when need <= 0;
    took := least(lot.remaining_paise, need);
    update public.north_stars set remaining_paise = remaining_paise - took where id = lot.id;
    insert into public.star_spends (star_id, spend_key, paise) values (lot.id, p_key, took);
    need := need - took;
  end loop;
  return p_paise - need;
end $$;

create or replace function public.attach_stars(p_key uuid, p_order text) returns void language sql security definer set search_path = public as $$
  update public.star_spends set order_id = p_order where spend_key = p_key;
$$;

-- Gives spent stars back (a failed checkout, or a cancelled order). Matches by checkout key or by order id.
create or replace function public.restore_stars(p_key uuid, p_order text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.star_spends;
begin
  for s in select * from public.star_spends where (p_key is not null and spend_key = p_key) or (p_order is not null and order_id = p_order) for update loop
    update public.north_stars set remaining_paise = least(amount_paise, remaining_paise + s.paise) where id = s.star_id;
    delete from public.star_spends where id = s.id;
  end loop;
end $$;

revoke all on function public.award_stars(text, integer, integer), public.spend_stars(text, integer, uuid), public.attach_stars(uuid, text), public.restore_stars(uuid, text) from public, anon, authenticated;
