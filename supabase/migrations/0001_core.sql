-- Core schema. Invite-only team of equal partners. Nothing is pre-filled.
-- Money: numeric(14,2). Quantities: numeric(14,3). Masters are archived, never deleted.


-- ---------- Team and access ----------
create table public.invite (
  email text primary key,
  invited_by uuid,
  created_at timestamptz not null default now()
);

create table public.member (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text not null,
  jobs text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.member m where m.id = auth.uid() and m.active)
$$;

-- Sign-up is allowed only for invited emails. The very first user becomes the founder member.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.member) then
    insert into public.member (id, email, name) values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', ''));
  elsif exists (select 1 from public.invite i where lower(i.email) = lower(new.email)) then
    insert into public.member (id, email, name) values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', ''));
    delete from public.invite where lower(email) = lower(new.email);
  else
    raise exception 'This email has not been invited. Ask a partner to add you.';
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- Settings and lists ----------
create table public.setting (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  value jsonb not null,
  effective_from date not null default current_date,
  set_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.setting (key, effective_from desc);

create table public.list_option (
  id uuid primary key default gen_random_uuid(),
  list_name text not null,
  label text not null,
  sort int not null default 0,
  active boolean not null default true,
  unique (list_name, label)
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  member uuid default auth.uid(),
  table_name text not null,
  row_id text,
  action text not null,
  old_row jsonb,
  new_row jsonb
);

create function public.audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (table_name, row_id, action, old_row, new_row)
  values (tg_table_name, coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id')), tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

-- ---------- Places, items, suppliers ----------
create table public.place (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  held_by uuid references public.member (id),
  city text, state text, pincode text, address text,
  activities text[] not null default '{}',
  is_main_hub boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index one_main_hub on public.place (is_main_hub) where is_main_hub;

create table public.item (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('raw_material','packaging','finished_stick','finished_good','consumable','asset')),
  name text not null,
  category text,
  base_unit text not null,
  reorder_level numeric(14,3),
  shelf_life_days int,
  hazard boolean not null default false,
  custom jsonb not null default '{}',
  active boolean not null default true,
  version int not null default 1,
  created_at timestamptz not null default now()
);

create table public.supplier (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text,
  gstin text, state text, contact text, payment_days int,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Stock: append-only movements ----------
create table public.stock_movement (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null unique,
  item_id uuid not null references public.item (id),
  place_id uuid not null references public.place (id),
  qty numeric(14,3) not null check (qty <> 0),
  unit text not null,
  unit_cost numeric(14,4),
  kind text not null check (kind in ('receipt','issue_to_batch','batch_output','packing_in','packing_out','dispatch','return','adjustment','transfer_out','transfer_in','giveaway','offline_sale','count_correction')),
  ref_type text, ref_id uuid,
  note text,
  member uuid default auth.uid(),
  at timestamptz not null default now()
);
create index on public.stock_movement (item_id, place_id);

create view public.stock_balance with (security_invoker = true) as
  select item_id, place_id, sum(qty) as qty from public.stock_movement group by item_id, place_id;

create function public.block_stock_negative() returns trigger
language plpgsql as $$
declare cur numeric;
begin
  if new.qty < 0 then
    perform pg_advisory_xact_lock(hashtextextended(new.item_id::text || new.place_id::text, 0));
    select coalesce(sum(qty), 0) into cur from public.stock_movement where item_id = new.item_id and place_id = new.place_id;
    if cur + new.qty < 0 then raise exception 'Not enough stock. Have %, need %.', cur, -new.qty; end if;
  end if;
  return new;
end $$;
create trigger stock_no_negative before insert on public.stock_movement for each row execute function public.block_stock_negative();

create function public.forbid_change() returns trigger language plpgsql as $$
begin raise exception '% is append-only. Add a reversing entry instead.', tg_table_name; end $$;
create trigger stock_immutable before update or delete on public.stock_movement for each row execute function public.forbid_change();
create trigger audit_immutable before update or delete on public.audit_log for each row execute function public.forbid_change();

-- ---------- Products, recipes, batches ----------
create table public.product (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  family text not null,
  status text not null default 'idea' check (status in ('idea','sampling','active','retired')),
  hsn text, gst_percent numeric(5,2), mrp numeric(14,2),
  net_qty numeric(14,3), net_unit text,
  item_id uuid references public.item (id),
  custom jsonb not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.recipe (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  output_qty numeric(14,3) not null,
  output_unit text not null,
  fragrance_percent numeric(5,2),
  fragrance_basis text check (fragrance_basis in ('total','wax')),
  wastage_percent numeric(5,2) not null default 0,
  cure_days int not null default 0,
  version int not null default 1,
  status text not null default 'draft' check (status in ('draft','approved','retired')),
  approved_by uuid references public.member (id),
  created_at timestamptz not null default now()
);
create table public.recipe_line (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipe (id) on delete cascade,
  item_id uuid not null references public.item (id),
  qty numeric(14,4) not null,
  unit text not null,
  share_percent numeric(5,2),
  note text
);

create table public.batch (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  recipe_id uuid not null references public.recipe (id),
  product_id uuid references public.product (id),
  place_id uuid not null references public.place (id),
  qty_planned numeric(14,3) not null,
  qty_made numeric(14,3),
  status text not null default 'planned' check (status in ('planned','poured','curing','ready','packed','failed')),
  cure_ready_on date,
  unit_cost numeric(14,4),
  maker uuid default auth.uid(),
  note text,
  made_on date not null default current_date,
  created_at timestamptz not null default now()
);

-- ---------- Partners and capital ----------
create table public.partner_ledger (
  id uuid primary key default gen_random_uuid(),
  partner uuid not null references public.member (id),
  kind text not null check (kind in ('money_in','bill_paid','stock_or_equipment','money_out')),
  amount numeric(14,2) not null check (amount > 0),
  counts_as text not null default 'capital' check (counts_as in ('capital','loan')),
  method text, note text,
  on_date date not null default current_date,
  ref_type text, ref_id uuid,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create trigger ledger_immutable before update or delete on public.partner_ledger for each row execute function public.forbid_change();

create table public.profit_split_rule (
  id uuid primary key default gen_random_uuid(),
  method text not null check (method in ('equal','by_capital','custom')),
  percents jsonb,
  payback_order text[] not null default '{loans,capital,split}',
  effective_from date not null default current_date
);

-- ---------- Buying, costs, payments ----------
create table public.receipt (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references public.supplier (id),
  invoice_no text, invoice_date date,
  place_id uuid references public.place (id),
  taxable numeric(14,2), gst numeric(14,2), freight numeric(14,2) default 0,
  paid_by uuid references public.member (id),   -- null = business account
  due_on date, paid_on date,
  created_at timestamptz not null default now()
);

create table public.expense (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  amount numeric(14,2) not null check (amount >= 0),
  gst_percent numeric(5,2),
  on_date date not null default current_date,
  paid_by uuid references public.member (id),
  applies_to text not null default 'business',
  vendor text, note text,
  repeat_every text,
  created_at timestamptz not null default now()
);

-- ---------- Selling ----------
create table public.channel (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  how_sold text not null default 'direct',
  money_arrives text not null default 'at_sale',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.channel_fee_rule (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channel (id) on delete cascade,
  name text not null,
  basis text not null,
  amount numeric(14,4) not null,
  payer text not null default 'seller',
  scope jsonb,
  effective_from date not null default current_date
);

create table public.customer (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text, gstin text, state text, address text, payment_days int,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.invoice_series (
  prefix text not null,
  fy text not null,
  last_no int not null default 0,
  primary key (prefix, fy)
);

create table public.invoice (
  id uuid primary key default gen_random_uuid(),
  series text not null,
  no int not null,
  number text generated always as (series || '/' || lpad(no::text, 4, '0')) stored,
  on_date date not null default current_date,
  customer_id uuid references public.customer (id),
  channel_id uuid references public.channel (id),
  place_of_supply text,
  taxable numeric(14,2) not null default 0,
  cgst numeric(14,2) not null default 0, sgst numeric(14,2) not null default 0, igst numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  status text not null default 'issued' check (status in ('issued','cancelled')),
  cancel_reason text,
  created_at timestamptz not null default now(),
  unique (series, no)
);
create table public.invoice_line (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoice (id) on delete cascade,
  product_id uuid references public.product (id),
  description text, hsn text,
  qty numeric(14,3) not null, price numeric(14,2) not null,
  discount numeric(14,2) not null default 0,
  gst_percent numeric(5,2) not null default 0,
  price_override_reason text
);

create function public.next_invoice_no(p_prefix text, p_fy text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_member() then raise exception 'Not allowed'; end if;
  insert into public.invoice_series (prefix, fy, last_no) values (p_prefix, p_fy, 1)
  on conflict (prefix, fy) do update set last_no = invoice_series.last_no + 1 returning last_no into n;
  return n;
end $$;

create function public.invoice_locked() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Invoices are never deleted. Cancel it instead.'; end if;
  if old.status = 'cancelled' then raise exception 'A cancelled invoice cannot change.'; end if;
  if new.status = 'issued' and (new.taxable, new.total, new.series, new.no) is distinct from (old.taxable, old.total, old.series, old.no) then
    raise exception 'An issued invoice cannot be edited. Cancel it and issue a new one.'; end if;
  return new;
end $$;
create trigger invoice_lock before update or delete on public.invoice for each row execute function public.invoice_locked();

create table public.payment (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('received','paid')),
  customer_id uuid references public.customer (id),
  supplier_id uuid references public.supplier (id),
  channel_id uuid references public.channel (id),
  invoice_id uuid references public.invoice (id),
  receipt_id uuid references public.receipt (id),
  amount numeric(14,2) not null check (amount > 0),
  on_date date not null default current_date,
  method text, reference text, note text,
  paid_by uuid references public.member (id),
  created_at timestamptz not null default now()
);

create table public.sale_return (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references public.invoice (id),
  what_happened text not null,
  product_id uuid references public.product (id),
  qty numeric(14,3) not null,
  reason text,
  restock boolean not null default false,
  shipping_cost numeric(14,2) default 0,
  refund numeric(14,2) default 0,
  on_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.giveaway (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  recipient text,
  item_id uuid not null references public.item (id),
  place_id uuid not null references public.place (id),
  qty numeric(14,3) not null check (qty > 0),
  unit_cost numeric(14,4),
  approved_by uuid references public.member (id),
  note text,
  on_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.offline_sale (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.place (id),
  where_sold text not null,
  product_id uuid not null references public.product (id),
  qty numeric(14,3) not null check (qty > 0),
  price numeric(14,2) not null,
  paid_via text,
  customer_id uuid references public.customer (id),
  on_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.stock_transfer (
  id uuid primary key default gen_random_uuid(),
  from_place uuid not null references public.place (id),
  to_place uuid not null references public.place (id),
  item_id uuid not null references public.item (id),
  qty numeric(14,3) not null check (qty > 0),
  unit text not null,
  why text, carrier text,
  shipping_cost numeric(14,2) default 0,
  status text not null default 'sent' check (status in ('sent','in_transit','received','short')),
  counted_qty numeric(14,3),
  sent_by uuid default auth.uid(), received_by uuid,
  note text,
  created_at timestamptz not null default now(),
  check (from_place <> to_place)
);

-- ---------- Row level security: every active partner can read and write; nobody else can see anything ----------
do $$
declare t text;
begin
  for t in select unnest(array[
    'setting','list_option','place','item','supplier','stock_movement','product','recipe','recipe_line','batch',
    'partner_ledger','profit_split_rule','receipt','expense','channel','channel_fee_rule','customer','invoice_series',
    'invoice','invoice_line','payment','sale_return','giveaway','offline_sale','stock_transfer']) loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy team_read on public.%I for select to authenticated using (public.is_member())', t);
    execute format('create policy team_insert on public.%I for insert to authenticated with check (public.is_member())', t);
    execute format('create policy team_update on public.%I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('create policy team_delete on public.%I for delete to authenticated using (public.is_member())', t);
  end loop;
end $$;

alter table public.member enable row level security;
create policy member_read on public.member for select to authenticated using (public.is_member());
create policy member_update_self on public.member for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

alter table public.invite enable row level security;
create policy invite_all on public.invite for all to authenticated using (public.is_member()) with check (public.is_member());

alter table public.audit_log enable row level security;
create policy audit_read on public.audit_log for select to authenticated using (public.is_member());

-- Audit the tables where changes matter most.
do $$
declare t text;
begin
  for t in select unnest(array['setting','place','item','supplier','product','recipe','invoice','profit_split_rule','channel','channel_fee_rule','customer']) loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit()', 'audit_' || t, t);
  end loop;
end $$;
