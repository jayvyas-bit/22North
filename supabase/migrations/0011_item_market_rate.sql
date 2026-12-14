-- Market price per counting unit (per kg, per L, per pcs). Optional; used to prefill purchases and as the cost until something is bought.
alter table public.item add column if not exists market_rate numeric(14,4);
notify pgrst, 'reload schema';

-- GST rate usually charged when buying this material (0, 5, 18, 40). Optional; fills the GST on purchases.
alter table public.item add column if not exists gst_rate numeric(5,2);
notify pgrst, 'reload schema';
