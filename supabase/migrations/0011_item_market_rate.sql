-- Market price per counting unit (per kg, per L, per pcs). Optional; used to prefill purchases and as the cost until something is bought.
alter table public.item add column if not exists market_rate numeric(14,4);
notify pgrst, 'reload schema';
