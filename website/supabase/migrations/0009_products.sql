-- Products edited or added from the admin. A row replaces the built-in product with the same id, or adds a new one.
create table if not exists public.products (
  id text primary key check (id ~ '^p[0-9]+$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  active boolean not null default true,
  sort integer not null default 0,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;

-- Public bucket for product photos. Only the server (service role) can write to it.
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do nothing;
