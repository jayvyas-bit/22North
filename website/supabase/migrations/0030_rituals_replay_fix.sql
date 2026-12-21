-- Rituals replay fix. A checkout retried with the same key but a different cart used to "restore" the Rituals spent
-- under that key, which also freed the Rituals behind the order already created, so they could be spent again.

-- Same key, different amount: refuse (-1) instead of returning the earlier spend as if it matched.
create or replace function public.spend_stars(p_email text, p_paise integer, p_key uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare lot public.north_stars; need int := p_paise; took int; done int;
begin
  select coalesce(sum(paise), 0) into done from public.star_spends where spend_key = p_key;
  if done > 0 then return case when done = p_paise then done else -1 end; end if;
  if p_paise <= 0 then return 0; end if;
  for lot in select * from public.north_stars where lower(email) = lower(p_email) and remaining_paise > 0 and expires_at > now() order by expires_at, created_at for update loop
    exit when need <= 0;
    took := least(lot.remaining_paise, need);
    update public.north_stars set remaining_paise = remaining_paise - took where id = lot.id;
    insert into public.star_spends (star_id, spend_key, paise) values (lot.id, p_key, took);
    need := need - took;
  end loop;
  return p_paise - need;
end $$;

-- A restore by checkout key can only undo a spend that never reached an order. Once attached to an order, only cancelling that order gives them back.
create or replace function public.restore_stars(p_key uuid, p_order text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.star_spends;
begin
  for s in select * from public.star_spends where (p_key is not null and spend_key = p_key and order_id is null) or (p_order is not null and order_id = p_order) for update loop
    update public.north_stars set remaining_paise = least(amount_paise, remaining_paise + s.paise) where id = s.star_id;
    delete from public.star_spends where id = s.id;
  end loop;
end $$;

revoke all on function public.spend_stars(text, integer, uuid), public.restore_stars(uuid, text) from public, anon, authenticated;
