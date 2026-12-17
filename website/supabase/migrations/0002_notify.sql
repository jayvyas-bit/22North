-- "Tell me when it is back" requests for sold-out products. Server-side access only (RLS on, no policies).
create table if not exists public.notify_requests (
  id bigint generated always as identity primary key,
  line_key text not null,
  email text not null check (length(email) <= 120),
  created_at timestamptz not null default now(),
  unique (line_key, email)
);
alter table public.notify_requests enable row level security;
