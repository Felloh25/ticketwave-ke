-- TicketWave KE: Movies section (now showing + coming soon), filled daily
-- from TMDB by scripts/movie_sync.py.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

create table if not exists public.movies (
  tmdb_id       bigint primary key,
  title         text not null,
  overview      text,
  poster_url    text,
  backdrop_url  text,
  release_date  date,
  genres        text[] default '{}',
  rating        numeric(3,1),
  trailer_url   text,
  status        text not null check (status in ('now_showing', 'coming_soon')),
  updated_at    timestamptz not null default now()
);

create index if not exists movies_status_date_idx on public.movies (status, release_date);

-- Anyone can read the movie list; only the sync script (service role) writes.
alter table public.movies enable row level security;

drop policy if exists "Movies are public" on public.movies;
create policy "Movies are public" on public.movies
  for select using (true);
