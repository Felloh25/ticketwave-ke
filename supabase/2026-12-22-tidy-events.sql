-- TicketWave KE: tidy event text and take down a few bad listings.
-- Supabase -> SQL Editor -> New query -> paste -> Run. Safe to run again.

-- 1. Take down: the Dubai meetup that came back on (#3464), a government
--    MoU signing that isn't a public event (#3470), and a fun walk listed in
--    the wrong town (#3469). Nothing is deleted.
update public.events set status = 'rejected'
where status = 'approved' and id in (3464, 3470, 3469);

-- 2. "&amp;" -> "&" in titles and places.
update public.events
set title = replace(replace(replace(title, '&amp;', '&'), '&quot;', '"'), '&#39;', ''''),
    location = replace(location, '&amp;', '&')
where title ~ '&(amp|quot|#39);' or location like '%&amp;%';

-- 3. Remove emoji from titles (the site uses icons, not emoji).
update public.events
set title = btrim(regexp_replace(
      regexp_replace(title, '[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D\u2B50]', '', 'g'),
      '\s{2,}', ' ', 'g'))
where title ~ '[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D\u2B50]';

-- 4. Drop the ", NA" some ticket sites add at the end of a place.
update public.events
set location = regexp_replace(location, '(,\s*NA)+\s*$', '')
where location ~ ',\s*NA\s*$';

-- 5. The empty leftover payments table from July (only if it's empty).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'payments_old') then
    if (select count(*) from public.payments_old) = 0 then
      drop table public.payments_old;
      raise notice 'Removed empty payments_old';
    else
      raise notice 'payments_old has rows, kept it';
    end if;
  end if;
end $$;

-- Check: all four numbers should be 0.
select
  (select count(*) from public.events where status = 'approved' and id in (3464, 3470, 3469)) as bad_still_live,
  (select count(*) from public.events where title ~ '&(amp|quot|#39);' or location like '%&amp;%') as html_codes_left,
  (select count(*) from public.events where title ~ '[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D\u2B50]') as emoji_titles_left,
  (select count(*) from public.events where location ~ ',\s*NA\s*$') as na_places_left;
