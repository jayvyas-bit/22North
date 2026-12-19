-- Shop (cash) sales: remember the GST rate at the time of sale. The price entered is GST-inclusive.
alter table public.offline_sale add column if not exists gst_percent numeric(5,2);
notify pgrst, 'reload schema';
