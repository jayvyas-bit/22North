-- Site content the owner edits in the admin: announcement bar, FAQ, policy page text, homepage headline.
-- One row per key (the admin uses key = 'site'). Only the server (service role) can read or write it.
-- Safe to run more than once. Until it is run, the shop shows its built-in wording.
create table if not exists public.site_content (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
