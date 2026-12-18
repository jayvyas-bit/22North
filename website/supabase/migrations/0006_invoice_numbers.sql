-- Sequential GST invoice numbers, one running series per financial year (April to March): 22N/25-26/0001
alter table public.orders add column if not exists invoice_no text unique;
create table if not exists public.invoice_counters (fy text primary key, last integer not null default 0);
alter table public.invoice_counters enable row level security;

-- Gives an order its invoice number once; calling again returns the same number. No gaps: the counter and the order update commit together.
create or replace function public.assign_invoice(p_id text) returns text language plpgsql security definer set search_path = public as $$
declare cur text; fy text; n int; ist timestamptz := now() at time zone 'Asia/Kolkata';
begin
  select invoice_no into cur from orders where id = p_id for update;
  if cur is not null then return cur; end if;
  if not found then return null; end if;
  fy := case when extract(month from ist) >= 4 then to_char(ist,'YY') || '-' || to_char(ist + interval '1 year','YY')
             else to_char(ist - interval '1 year','YY') || '-' || to_char(ist,'YY') end;
  insert into invoice_counters(fy,last) values (fy,1) on conflict (fy) do update set last = invoice_counters.last + 1 returning last into n;
  cur := '22N/' || fy || '/' || lpad(n::text, 4, '0');
  update orders set invoice_no = cur where id = p_id;
  return cur;
end $$;
