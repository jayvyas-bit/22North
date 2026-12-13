-- Bills to pay later, repeating costs, channel fees and cash on delivery.
alter table public.expense add column if not exists due_on date;
alter table public.expense add column if not exists paid_on date;
alter table public.expense add column if not exists repeat_of uuid;
alter table public.channel add column if not exists fee_percent numeric(5,2) not null default 0;
alter table public.invoice add column if not exists cod boolean not null default false;
