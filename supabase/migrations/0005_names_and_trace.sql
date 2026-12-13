-- Names for partners, and who recorded what.

-- A name can be given when a partner is allowed in; it becomes their name at first login.
alter table public.invite add column if not exists name text;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv_name text;
begin
  select i.name into inv_name from public.invite i where lower(i.email) = lower(new.email);
  if not exists (select 1 from public.member) then
    insert into public.member (id, email, name) values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), ''));
  elsif exists (select 1 from public.invite i where lower(i.email) = lower(new.email)) then
    insert into public.member (id, email, name) values (new.id, new.email, coalesce(inv_name, ''));
    delete from public.invite where lower(email) = lower(new.email);
  else
    raise exception 'This email has not been invited. Ask a partner to add you.';
  end if;
  return new;
end $$;

-- Any partner can correct a partner's name (nothing else about them).
create or replace function public.set_member_name(member_id uuid, new_name text) returns void
language sql security definer set search_path = public as $$
  update public.member set name = trim(new_name) where id = member_id and public.is_member()
$$;
grant execute on function public.set_member_name(uuid, text) to authenticated;

-- Who recorded each entry (the time is already kept as created_at).
alter table public.expense add column if not exists created_by uuid default auth.uid();
alter table public.invoice add column if not exists created_by uuid default auth.uid();
alter table public.payment add column if not exists created_by uuid default auth.uid();
alter table public.sale_return add column if not exists created_by uuid default auth.uid();
alter table public.giveaway add column if not exists created_by uuid default auth.uid();
alter table public.offline_sale add column if not exists created_by uuid default auth.uid();
alter table public.batch add column if not exists created_by uuid default auth.uid();
