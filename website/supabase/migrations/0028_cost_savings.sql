-- Cost-saving: remember what the courier really charged for a parcel, so "What each order really cost you" can use the real figure
-- instead of an estimate. Optional: everything works without it. Safe to run more than once. Nothing is written to it yet; the courier
-- booking code can fill it in when it knows the charge (paise).
alter table orders add column if not exists shipping_cost_paise integer check (shipping_cost_paise is null or shipping_cost_paise >= 0);
