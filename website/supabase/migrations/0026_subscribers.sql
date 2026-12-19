-- People who left their email on the home page to hear about new batches. Server-side only (RLS on, no policies).
create table if not exists public.subscribers (
  email text primary key,
  source text not null default 'home',
  created_at timestamptz not null default now()
);
alter table public.subscribers enable row level security;
