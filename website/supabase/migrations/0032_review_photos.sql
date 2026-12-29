-- Photos buyers attach to a review (up to 3). Stored in the public product-images bucket under reviews/; only reviews the owner approves are listed.
alter table public.reviews add column if not exists photos text[] not null default '{}';
alter table public.reviews drop constraint if exists reviews_photos_max;
alter table public.reviews add constraint reviews_photos_max check (cardinality(photos) <= 3);
