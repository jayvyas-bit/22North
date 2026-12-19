-- Who may open /admin. Managed from Admin > Team. ADMIN_EMAILS in Vercel stays as the always-on owner list (cannot be locked out).
create table if not exists public.admins (
  email text primary key check (email = lower(email)),
  role text not null default 'staff' check (role in ('owner','staff')),
  active boolean not null default true,
  added_by text,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security; -- no policies: only the server (service role) reads it
