-- TicketWave KE: "Plan it with friends" links.
-- Someone makes a plan for an event, shares the link in a WhatsApp group,
-- and friends answer I'm in / Maybe / Can't without signing up.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

create table if not exists public.plans (
  code        text primary key,                     -- short code in the link: /p/AbC123xy
  event_id    bigint not null references public.events(id) on delete cascade,
  title       text,                                  -- e.g. "Campus squad"
  host_name   text,
  created_at  timestamptz not null default now()
);
create index if not exists plans_event_idx on public.plans (event_id);

create table if not exists public.plan_responses (
  id          bigserial primary key,
  plan_code   text not null references public.plans(code) on delete cascade,
  name        text not null,
  answer      text not null check (answer in ('in', 'maybe', 'out')),
  token_hash  text not null,                         -- lets a person change their own answer
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (plan_code, token_hash)
);
create index if not exists plan_responses_plan_idx on public.plan_responses (plan_code);

-- Only the website's server reads and writes these (RLS on, no public policies).
alter table public.plans enable row level security;
alter table public.plan_responses enable row level security;
