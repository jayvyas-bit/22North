-- Which courier an order was booked with: 'delhivery' or 'shadowfax'. Safe to run more than once.
-- null means Delhivery: every order booked before this column existed was a Delhivery booking, so nothing needs filling in.
alter table orders add column if not exists courier text;
alter table orders drop constraint if exists orders_courier_check;
alter table orders add constraint orders_courier_check check (courier is null or courier in ('delhivery', 'shadowfax'));
