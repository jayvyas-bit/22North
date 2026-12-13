-- A recipe makes one finished item. Lets a batch add the right product to stock.
alter table public.recipe add column if not exists output_item_id uuid references public.item (id);
