-- TicketWave KE: take private/personal gatherings off the site.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- Nothing is deleted: matching events are set to 'rejected', so you can
-- re-approve any of them from Admin if one was a mistake.

update public.events
set status = 'rejected'
where status = 'approved'
  and (
       title ~* '\m(wedding|funeral|burial|memorial|remembrance|requiem|ruracio|dowry)\M'
    or title ~* '\mbirthday\M(?!\s+bash)'
    or title ~* '\m(baby shower|bridal shower|gender reveal|send[- ]?off|engagement party|class reunion|family reunion)\M'
  )
returning id, title;
