-- Shared rate limiter so limits hold across all serverless instances. Keys are hashed on the server.
create table if not exists public.rate_hits (key text not null, at timestamptz not null default now());
create index if not exists rate_hits_key_at on public.rate_hits (key, at);
alter table public.rate_hits enable row level security;

-- Records one hit and returns true if it is within `p_max` hits per `p_secs` seconds.
create or replace function public.rate_hit(p_key text, p_max int, p_secs int) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from rate_hits where at < now() - interval '1 day';
  select count(*) into n from rate_hits where key = p_key and at > now() - make_interval(secs => p_secs);
  if n >= p_max then return false; end if;
  insert into rate_hits(key) values (p_key);
  return true;
end $$;
