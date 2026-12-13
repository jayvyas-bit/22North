-- A recipe makes one finished item. Lets a batch add the right product to stock.
alter table public.recipe add column if not exists output_item_id uuid references public.item (id);
-- A selling price on the product (before GST).
alter table public.product add column if not exists sell_price numeric(14,2);
-- Bills to pay later, repeating costs, channel fees and cash on delivery.
alter table public.expense add column if not exists due_on date;
alter table public.expense add column if not exists paid_on date;
alter table public.expense add column if not exists repeat_of uuid;
alter table public.channel add column if not exists fee_percent numeric(5,2) not null default 0;
alter table public.invoice add column if not exists cod boolean not null default false;
