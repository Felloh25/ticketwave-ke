-- TicketWave KE: URGENT security fix.
-- Before this, anyone with the site's public database key could:
--   * read every ticket order (names, emails, phones), contact message and
--     planner application;
--   * add, change or delete ANY event or gallery item.
-- After this: the public can only read what the site shows; customers can
-- read their own orders; only admins (and the website's server) can change
-- anything. The website's server uses the service key, which these rules
-- don't affect, so the scraper, cron jobs and forms keep working.
--
-- Supabase -> SQL Editor -> New query -> paste -> Run. Safe to run again.

-- Who is an admin: the same check the website uses (app_metadata.role).
create or replace function public.is_admin() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

-- 1. Events: public reads approved ones only; admins manage all.
drop policy if exists "Allow all operations on events" on public.events;
drop policy if exists "Admins manage events" on public.events;
create policy "Admins manage events" on public.events
  for all using (public.is_admin()) with check (public.is_admin());

-- 2. Gallery (past events): public reads; admins manage.
drop policy if exists "Allow all operations on past events" on public.past_events;
drop policy if exists "Admins manage past events" on public.past_events;
create policy "Admins manage past events" on public.past_events
  for all using (public.is_admin()) with check (public.is_admin());

-- 3. Orders: nobody reads them all except admins; a signed-in customer
--    reads only orders made with their own email. Orders are created by the
--    website's server only.
drop policy if exists "Allow public to read orders" on public.orders;
drop policy if exists "Allow public to insert orders" on public.orders;
drop policy if exists "Admins manage orders" on public.orders;
drop policy if exists "Customers read their own orders" on public.orders;
create policy "Admins manage orders" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());
create policy "Customers read their own orders" on public.orders
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

-- 4. Contact messages and planner applications: admins only.
drop policy if exists "Allow public to read contact messages" on public.contact_messages;
drop policy if exists "Admins manage contact messages" on public.contact_messages;
create policy "Admins manage contact messages" on public.contact_messages
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Allow public to read planner applications" on public.planner_applications;
drop policy if exists "Admins manage planner applications" on public.planner_applications;
create policy "Admins manage planner applications" on public.planner_applications
  for all using (public.is_admin()) with check (public.is_admin());

-- Row level security on for all of them (rules only work when it's on).
alter table public.events enable row level security;
alter table public.past_events enable row level security;
alter table public.orders enable row level security;
alter table public.contact_messages enable row level security;
alter table public.planner_applications enable row level security;

-- Check: should list only the safe rules above plus the public "read" ones.
select tablename, policyname, cmd from pg_policies
where schemaname = 'public'
  and tablename in ('events','past_events','orders','contact_messages','planner_applications')
order by 1, 3;
