-- Discount codes. Checked and redeemed on the server only (RLS on, no policies).
create table if not exists public.coupons (
  code text primary key check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,24}$'),
  kind text not null check (kind in ('percent','flat')),
  value integer not null check (value > 0),            -- percent (1-100) or rupees off
  min_subtotal_rupees integer not null default 0 check (min_subtotal_rupees >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  used integer not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.coupons enable row level security;
alter table public.orders add column if not exists discount_paise integer not null default 0 check (discount_paise >= 0);
alter table public.orders add column if not exists coupon_code text;

-- Counts one use, only if the code is still valid. Returns false when it was used up in the meantime.
create or replace function public.redeem_coupon(p_code text) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update coupons set used = used + 1
   where code = p_code and active and (max_uses is null or used < max_uses) and (expires_at is null or expires_at > now());
  get diagnostics n = row_count;
  return n = 1;
end $$;
