-- TicketWave KE: stop the browser writing straight into these tables.
-- The contact form, planner applications and reviews now go through the
-- website's own server routes (with spam traps and limits), which use the
-- service key and are not affected by these rules.
--
-- Run this ONLY AFTER the new website code is live.
-- Supabase -> SQL Editor -> New query -> paste -> Run. Safe to run again.

do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('contact_messages', 'planner_applications', 'event_reviews')
      and cmd in ('INSERT', 'ALL')
      and roles && array['anon', 'authenticated', 'public']::name[]
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    raise notice 'Removed % on %', p.policyname, p.tablename;
  end loop;
end $$;

-- Row level security stays on, so with no insert rule only the server can add rows.
alter table public.contact_messages enable row level security;
alter table public.planner_applications enable row level security;
alter table public.event_reviews enable row level security;

-- Reviews stay readable by everyone (they show on event pages).
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'event_reviews' and cmd = 'SELECT'
  ) then
    create policy "Reviews are public" on public.event_reviews for select using (true);
  end if;
end $$;
