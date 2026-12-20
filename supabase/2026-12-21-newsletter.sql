-- TicketWave KE: "What's on this weekend" email list.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
create extension if not exists pgcrypto;

create table if not exists public.newsletter_subscribers (
  id               bigserial primary key,
  email            text not null,
  city             text,                         -- optional favourite town
  token            uuid not null default gen_random_uuid(),  -- for the unsubscribe link
  created_at       timestamptz not null default now(),
  unsubscribed_at  timestamptz
);
create unique index if not exists newsletter_subscribers_email_idx on public.newsletter_subscribers (lower(email));

-- Only the server (service role) reads or writes this list.
alter table public.newsletter_subscribers enable row level security;
