-- TicketWave KE: QR tickets, check-in and "people going" counts.
-- Run this ONCE in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- It is safe to run again; nothing is deleted.

-- 1. Link each booking to its event (so we can count "X going" per event).
alter table public.orders add column if not exists event_id bigint;

-- Fill it in for bookings made before this change, matched by event title.
update public.orders o
set event_id = e.id
from public.events e
where o.event_id is null
  and o.event_title = e.title;

create index if not exists orders_event_id_idx on public.orders (event_id);

-- 2. A random, unguessable code for each ticket. This is what the QR code holds.
--    Existing bookings get one automatically too.
alter table public.orders
  add column if not exists ticket_code text
  default replace(gen_random_uuid()::text, '-', '');

update public.orders
set ticket_code = replace(gen_random_uuid()::text, '-', '')
where ticket_code is null;

create unique index if not exists orders_ticket_code_idx on public.orders (ticket_code);

-- 3. When the ticket was scanned at the door (empty = not used yet).
alter table public.orders add column if not exists checked_in_at timestamptz;
