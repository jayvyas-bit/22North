-- Return and exchange requests. Created from the public form (order number plus its email), handled in the admin. Server-side access only.
create table if not exists public.return_requests (
  id bigint generated always as identity primary key,
  order_id text not null,
  email text not null,
  kind text not null check (kind in ('refund','replacement')),
  reason text not null check (reason in ('damaged','wrong_item','defective','other')),
  details text not null check (length(details) between 1 and 2000),
  status text not null default 'requested' check (status in ('requested','approved','rejected','completed')),
  admin_note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists return_requests_order_idx on public.return_requests (order_id);
alter table public.return_requests enable row level security;
