-- Customer notes and tags, and more staff roles (manager, packer, support). Safe to run more than once.

-- 1. Private notes and tags the owner adds to a customer. Keyed by lowercase email. Server-side access only.
create table if not exists public.customer_meta (
  email text primary key check (email = lower(email)),
  tags text[] not null default '{}',
  note text not null default '' check (length(note) <= 2000),
  updated_by text,
  updated_at timestamptz not null default now()
);
alter table public.customer_meta enable row level security; -- no policies: only the server (service role) reads it

-- 2. Team roles. Before: owner or staff. Now also manager, packer and support. Old 'staff' rows keep working.
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.admins'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%role%' loop
    execute format('alter table public.admins drop constraint %I', c);
  end loop;
  alter table public.admins add constraint admins_role_check check (role in ('owner','manager','packer','support','staff'));
end $$;
-- The largest refund a manager may make is stored in the existing settings table under the key 'roles' (set from Admin > Team); nothing else is needed.
