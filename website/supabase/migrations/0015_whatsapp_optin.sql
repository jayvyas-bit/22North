-- Customer ticked "send order updates on WhatsApp" at checkout. Nobody is messaged unless this is true.
alter table public.orders add column if not exists whatsapp_optin boolean not null default false;
