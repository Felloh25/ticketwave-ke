-- TicketWave KE: fix old event data.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- 1. Old scraped events were saved as source = 'manual' (the column default),
--    so the site treated them as our own free events. Any event that did NOT
--    come from a planner application is really from another organiser.
update public.events e
set source = 'scraped'
where coalesce(e.source, 'manual') = 'manual'
  and not exists (
    select 1 from public.planner_applications pa
    where lower(trim(pa.event_name)) = lower(trim(e.title))
  );

-- 2. Tours and trips get their own "Travel" category instead of Music/Networking.
update public.events
set tag = 'Travel'
where tag <> 'Travel'
  and (title ilike '%tour%' or title ilike '%roadtrip%' or title ilike '%road trip%'
       or title ilike '%safari%' or title ilike '%getaway%' or title ilike '%excursion%'
       or title ilike '%diani%' or title ilike '%zanzibar%');

-- 3. Show what's left as "our own" events, so you can check them.
select id, title, date, price, tag, source
from public.events
where source <> 'scraped'
order by id desc;
