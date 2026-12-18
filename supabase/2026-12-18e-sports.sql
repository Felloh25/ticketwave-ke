-- TicketWave KE: Sports section (upcoming fixtures + recent results),
-- filled by scripts/sports_sync.py from football-data.org.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

create table if not exists public.sports_matches (
  id                 text primary key,          -- e.g. 'fd-537785'
  competition        text not null,
  competition_code   text not null,
  competition_emblem text,
  home_team          text not null,
  away_team          text not null,
  home_crest         text,
  away_crest         text,
  kickoff_at         timestamptz not null,
  status             text not null,             -- SCHEDULED, TIMED, IN_PLAY, PAUSED, FINISHED, POSTPONED...
  home_score         int,
  away_score         int,
  matchday           int,
  stage              text,
  updated_at         timestamptz not null default now()
);

create index if not exists sports_matches_kickoff_idx on public.sports_matches (kickoff_at);

-- Anyone can read fixtures/results; only the sync script (service role) writes.
alter table public.sports_matches enable row level security;

drop policy if exists "Sports matches are public" on public.sports_matches;
create policy "Sports matches are public" on public.sports_matches
  for select using (true);
