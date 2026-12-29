-- Phone sign-in. A phone number can sign in to an account only after its owner verified it with a code while signed in.
-- One number belongs to one account. Only the server (service role) touches this table; there are no policies on purpose.
create table if not exists public.login_phones (
  phone text primary key check (phone ~ '^[6-9][0-9]{9}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.login_phones enable row level security;
