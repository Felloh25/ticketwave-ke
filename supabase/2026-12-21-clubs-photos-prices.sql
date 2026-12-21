-- TicketWave KE: club photos + clearer joining prices.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

alter table public.clubs add column if not exists image_url text;
alter table public.clubs add column if not exists image_credit text;
alter table public.clubs add column if not exists image_source text;

-- Prices found on the clubs' own pages and in news reports (Dec 2026).
-- "Ask the club" where no price is published.
update public.clubs set cost = 'Free' where slug in ('we-run-nairobi','founders-running-club-nairobi','critical-mass-nairobi','dada-rides','soma-nami-books','gdg-nairobi','python-nairobi','nairobi-js','cloud-native-nairobi','tech-sisters-kenya');
update public.clubs set cost = 'KSh 600 per run as a guest (yearly membership also available)' where slug = 'urban-swaras-running-club';
update public.clubs set cost = 'About KSh 200 per run, no membership fee' where slug = 'nairobi-hash-house-harriers';
update public.clubs set cost = 'Guest day pass from KSh 400; yearly membership available' where slug = 'mountain-club-of-kenya';
update public.clubs set cost = 'Day membership on the walk; free for Nature Kenya members' where slug = 'nature-kenya';
update public.clubs set cost = 'KSh 1,500 per meet-up (lunch and a book included)' where slug = 'the-social-book-club';
update public.clubs set cost = 'Ask the club' where slug in ('karura-running-club','karen-track-and-fitness-club','kitengela-mbuni-runners','kwea-milele','serenity-social-club','spin-kings-kenya','pedalwise-cycling-club','nairobi-book-love','nakuru-readers-club','kwani-open-mic','poetry-nights-nairobi','cre8tive-spills');
update public.clubs set cost = 'Paid per trip (transport included) — ask for this weekend''s price' where slug = 'lets-drift';
update public.clubs set cost = 'Ticket per meet-up — ask for the current price' where slug = 'roses-and-wine-romance-book-club';
