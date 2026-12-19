-- GST paid on purchases and costs (input tax credit), kept apart from the expense and stock rows.
create table if not exists public.input_tax (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('stock','expense')),
  ref_id uuid not null,
  on_date date not null,
  label text not null default '',
  gst_percent numeric not null default 0,
  taxable numeric not null default 0,
  tax numeric not null default 0,
  eligible boolean not null default true,
  supplier_gstin text,
  bill_no text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.input_tax enable row level security;
create policy team_read on public.input_tax for select to authenticated using (public.is_member());
create policy team_insert on public.input_tax for insert to authenticated with check (public.is_member());
create policy team_update on public.input_tax for update to authenticated using (public.is_member()) with check (public.is_member());
create policy team_delete on public.input_tax for delete to authenticated using (public.is_member());
notify pgrst, 'reload schema';
