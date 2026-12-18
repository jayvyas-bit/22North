-- Abandoned-cart reminders. One row per email: the last cart they typed an email for. Server-side access only.
create table if not exists public.abandoned_carts (
  email text primary key check (length(email) <= 120),
  items jsonb not null,
  saved_at timestamptz not null default now(),
  reminded_at timestamptz
);
alter table public.abandoned_carts enable row level security;
-- Anyone who unsubscribed gets no marketing-style email (reminders). Order emails are not affected.
create table if not exists public.email_optout (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.email_optout enable row level security;
