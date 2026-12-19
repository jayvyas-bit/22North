-- Product reviews. Written only by buyers (a signed link in the "delivered" email), shown after the owner approves. Server-side access only.
create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  product_slug text not null check (length(product_slug) between 2 and 60),
  order_id text not null,
  name text not null check (length(name) between 1 and 60),
  rating integer not null check (rating between 1 and 5),
  body text not null check (length(body) between 1 and 1200),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  unique (order_id, product_slug)
);
create index if not exists reviews_product_idx on public.reviews (product_slug, status);
alter table public.reviews enable row level security;
