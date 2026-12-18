-- Gift cards: stored value, spent at checkout. Checked and spent on the server only (RLS on, no policies).
create table if not exists public.gift_cards (
  code text primary key check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,24}$'),
  initial_paise integer not null check (initial_paise > 0),
  balance_paise integer not null check (balance_paise >= 0),
  recipient_email text,
  note text,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.gift_cards enable row level security;

-- Takes up to p_paise off a card's balance in one step. Returns how much was taken (0 if the card is unusable).
create or replace function public.spend_gift_card(p_code text, p_paise integer) returns integer language plpgsql security definer set search_path = public as $$
declare bal int; taken int;
begin
  select balance_paise into bal from gift_cards
   where code = p_code and active and balance_paise > 0 and (expires_at is null or expires_at > now()) for update;
  if not found or p_paise <= 0 then return 0; end if;
  taken := least(bal, p_paise);
  update gift_cards set balance_paise = balance_paise - taken where code = p_code;
  return taken;
end $$;

create or replace function public.restore_gift_card(p_code text, p_paise integer) returns void language sql security definer set search_path = public as $$
  update gift_cards set balance_paise = least(initial_paise, balance_paise + p_paise) where code = p_code and p_paise > 0;
$$;

-- A cancelled unpaid order gives its gift-card value back.
create or replace function public.cancel_order(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.status not in ('awaiting_payment','placed') then return; end if;
  update public.inventory i set on_hand = i.on_hand + l.qty from public.order_lines l where l.order_id = p_id and l.line_key = i.line_key;
  update public.orders set status = 'cancelled', updated_at = now() where id = p_id;
  if o.coupon_code is not null and o.discount_paise > 0 then perform public.restore_gift_card(o.coupon_code, o.discount_paise); end if;
end $$;

revoke all on function public.spend_gift_card(text, integer), public.restore_gift_card(text, integer), public.cancel_order(text) from public, anon, authenticated;
