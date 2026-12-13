-- Other costs per piece (transport, labour, packaging ...) kept on the product as a small list.
alter table public.product add column if not exists extra_costs jsonb not null default '[]'::jsonb;
notify pgrst, 'reload schema';
