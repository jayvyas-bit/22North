-- Internal note on each order, and a log of what admins changed. Server-side access only (RLS on, no policies).
alter table public.orders add column if not exists admin_note text not null default '' check (length(admin_note) <= 2000);
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  admin_email text not null,
  action text not null,
  target text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);
alter table public.admin_log enable row level security;
