-- Basic usage numbers for the site owner (US-24): daily visitors, returning visitors and
-- how often each spread is used. Only a random browser id, the event and the spread are
-- kept: no question, reading text, email or user id (US-24 AC3).

create table public.usage_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- The calendar day in Taiwan, as for the daily card and the AI limits.
  day date not null default (now() at time zone 'Asia/Taipei')::date,
  visitor_id uuid not null,
  event text not null check (event in ('visit', 'reading_completed')),
  spread text check (spread ~ '^[a-z0-9-]{1,40}$'),
  constraint usage_events_spread_only_for_readings
    check ((event = 'reading_completed') = (spread is not null))
);

-- One visit per browser per day, however many pages it opens.
create unique index usage_events_one_visit_per_day
  on public.usage_events (visitor_id, day) where event = 'visit';
create index usage_events_day_idx on public.usage_events (day);

-- RLS on with no policies: nobody reads or writes the table directly, only through the
-- two functions below.
alter table public.usage_events enable row level security;

-- Who may read the numbers. Rows are added by the project owner in the SQL editor:
--   insert into public.stats_admins (user_id)
--   select id from auth.users where email = '<owner email>';
create table public.stats_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.stats_admins enable row level security;

create function public.record_usage_event(p_visitor uuid, p_event text, p_spread text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.usage_events (visitor_id, event, spread)
  values (p_visitor, p_event, p_spread)
  on conflict (visitor_id, day) where event = 'visit' do nothing;
$$;

revoke all on function public.record_usage_event(uuid, text, text) from public;
grant execute on function public.record_usage_event(uuid, text, text) to anon, authenticated;

create function public.usage_events_since(p_days integer)
returns table (day date, visitor_id uuid, event text, spread text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.stats_admins a where a.user_id = auth.uid()) then
    raise exception 'only stats admins can read usage events' using errcode = '42501';
  end if;
  return query
    select e.day, e.visitor_id, e.event, e.spread
    from public.usage_events e
    where e.day > (now() at time zone 'Asia/Taipei')::date - least(greatest(p_days, 1), 366)
    order by e.day;
end;
$$;

revoke all on function public.usage_events_since(integer) from public;
grant execute on function public.usage_events_since(integer) to authenticated;
