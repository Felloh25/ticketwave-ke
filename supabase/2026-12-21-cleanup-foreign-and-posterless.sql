-- TicketWave KE: take down events that shouldn't be listed.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- Nothing is deleted: the events are set to 'rejected' and stop showing.

update public.events
set status = 'rejected'
where status = 'approved'
  and id in (
    -- Outside Kenya (US / Johannesburg / Dubai / New Zealand meetups and online groups)
    3293, 3325, 3327, 3328, 3329, 3396, 3397, 3435, 3436, 3464, 3453,
    -- No real poster and no link to the event's own page, so they can't be checked
    3111, 3112, 3225, 3229, 3282
  );

-- Should say: UPDATE 16
