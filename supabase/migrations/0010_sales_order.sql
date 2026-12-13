-- Customer orders and quotes, before an invoice is made.
create table if not exists public.sales_order (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer(id),
  due_date date,
  note text,
  lines jsonb not null default '[]',
  done boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.sales_order enable row level security;
create policy team_read on public.sales_order for select to authenticated using (public.is_member());
create policy team_insert on public.sales_order for insert to authenticated with check (public.is_member());
create policy team_update on public.sales_order for update to authenticated using (public.is_member()) with check (public.is_member());
create policy team_delete on public.sales_order for delete to authenticated using (public.is_member());
notify pgrst, 'reload schema';
