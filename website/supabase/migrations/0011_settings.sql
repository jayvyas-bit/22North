-- Shop settings the owner edits in the admin (shipping, free-shipping threshold, cash on delivery). One row per key.
create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table settings enable row level security;
