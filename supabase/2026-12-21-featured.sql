-- TicketWave KE: featured (paid) listings.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- An event is "featured" until this time (set from Admin -> Promotions).
alter table public.events add column if not exists featured_until timestamptz;
create index if not exists events_featured_idx on public.events (featured_until) where featured_until is not null;

-- Organisers asking to be featured (from the /promote page).
create table if not exists public.promo_requests (
  id          bigserial primary key,
  event_id    bigint references public.events(id) on delete set null,
  event_text  text,          -- event name or link if it isn't on the site yet
  name        text not null,
  contact     text not null, -- phone/WhatsApp or email
  plan        text not null,
  message     text,
  status      text not null default 'new' check (status in ('new', 'done', 'declined')),
  created_at  timestamptz not null default now()
);
create index if not exists promo_requests_status_idx on public.promo_requests (status, created_at desc);
-- Only the server (service role) reads and writes these.
alter table public.promo_requests enable row level security;
