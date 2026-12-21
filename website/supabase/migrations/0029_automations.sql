-- Automations (reminders, daily summary, weekly backup note, review requests). Safe to run more than once.
-- One row per email or note ever sent by an automation. The primary key is what stops anyone being emailed twice:
-- a job inserts the row first and only sends if the insert worked.
create table if not exists public.automation_sent (
  kind text not null,          -- 'cart2' | 'review' | 'summary' | 'backup'
  ref text not null,           -- what it was about: an order id, an email plus cart time, or a date
  sent_at timestamptz not null default now(),
  primary key (kind, ref)
);
alter table public.automation_sent enable row level security; -- server-side only, no policies
