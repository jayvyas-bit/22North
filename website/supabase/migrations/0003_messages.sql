-- Contact-form messages, shown in the admin Messages tab. Server-side access only (RLS on, no policies).
create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  name text not null check (length(name) between 1 and 80),
  email text not null check (length(email) <= 120),
  message text not null check (length(message) between 1 and 4000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
