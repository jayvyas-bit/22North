-- North Rituals: take earned Rituals back when an order is refunded, let the owner grant or remove Rituals by hand,
-- and remember which expiring batches already had a reminder email. Server-side only (RLS on, no policies).
alter table public.north_stars add column if not exists reminded_at timestamptz;

create table if not exists public.star_adjustments (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  paise integer not null,               -- signed: + added, - removed
  reason text not null default '',
  by text not null default '',
  order_id text,
  created_at timestamptz not null default now()
);
create index if not exists star_adjustments_email_idx on public.star_adjustments (lower(email));
alter table public.star_adjustments enable row level security;

-- A refunded order gives back its Rituals: whatever is still unspent from that order's batch is removed. Safe to repeat.
create or replace function public.clawback_stars(p_order text) returns integer
language plpgsql security definer set search_path = public as $$
declare lot public.north_stars; took int;
begin
  select * into lot from public.north_stars where order_id = p_order for update;
  if not found or lot.remaining_paise <= 0 then return 0; end if;
  took := lot.remaining_paise;
  update public.north_stars set remaining_paise = 0 where id = lot.id;
  insert into public.star_adjustments (email, paise, reason, by, order_id) values (lot.email, -took, 'Order refunded', 'system', p_order);
  return took;
end $$;

-- Owner adjustment. Positive: a new batch that expires in p_days. Negative: taken from the soonest-to-expire batches first.
-- Returns the signed amount actually applied (a removal is capped at the balance).
create or replace function public.adjust_stars(p_email text, p_paise integer, p_days integer, p_reason text, p_by text) returns integer
language plpgsql security definer set search_path = public as $$
declare lot public.north_stars; need int; took int; total int := 0;
begin
  if p_paise = 0 then return 0; end if;
  if p_paise > 0 then
    insert into public.north_stars (email, order_id, amount_paise, remaining_paise, expires_at)
    values (lower(p_email), 'adj-' || gen_random_uuid()::text, p_paise, p_paise, now() + make_interval(days => p_days));
    insert into public.star_adjustments (email, paise, reason, by) values (lower(p_email), p_paise, coalesce(p_reason, ''), coalesce(p_by, ''));
    return p_paise;
  end if;
  need := -p_paise;
  for lot in select * from public.north_stars where lower(email) = lower(p_email) and remaining_paise > 0 and expires_at > now() order by expires_at, created_at for update loop
    exit when need <= 0;
    took := least(lot.remaining_paise, need);
    update public.north_stars set remaining_paise = remaining_paise - took where id = lot.id;
    need := need - took; total := total + took;
  end loop;
  if total > 0 then insert into public.star_adjustments (email, paise, reason, by) values (lower(p_email), -total, coalesce(p_reason, ''), coalesce(p_by, '')); end if;
  return -total;
end $$;

revoke all on function public.clawback_stars(text), public.adjust_stars(text, integer, integer, text, text) from public, anon, authenticated;
