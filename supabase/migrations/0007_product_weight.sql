alter table public.product add column if not exists weight_g numeric;
notify pgrst, 'reload schema';
