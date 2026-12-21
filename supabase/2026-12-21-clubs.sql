-- TicketWave KE: Clubs & communities directory.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

create table if not exists public.clubs (
  id            bigserial primary key,
  slug          text not null unique,
  name          text not null,
  category      text not null,
  town          text not null,
  area          text,
  blurb         text,                 -- one line for the card
  description   text,
  meets         text,                 -- e.g. "Saturdays, early morning"
  cost          text,                 -- e.g. "Free" / "Guest fee per run"
  how_to_join   text,
  website       text,
  instagram     text,                 -- handle without @
  tags          text[] not null default '{}',
  featured      boolean not null default false,
  status        text not null default 'approved' check (status in ('approved', 'pending', 'hidden')),
  submitted_by  text,                 -- name/contact from "Suggest a club"
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists clubs_category_idx on public.clubs (category);
create index if not exists clubs_town_idx on public.clubs (lower(town));
create index if not exists clubs_status_idx on public.clubs (status);

-- Anyone can see approved clubs; only the server (service role) writes.
alter table public.clubs enable row level security;
drop policy if exists "Approved clubs are public" on public.clubs;
create policy "Approved clubs are public" on public.clubs
  for select using (status = 'approved');

-- Starter list. Meeting times and fees change, so each page tells people to
-- check the club's own page for the next meet-up. Edit any of it in Admin.
insert into public.clubs (slug, name, category, town, area, blurb, description, meets, cost, how_to_join, website, tags, featured) values
-- Running
('we-run-nairobi', 'We Run Nairobi', 'Running', 'Nairobi', 'Westlands / Riverside', 'Nairobi''s biggest free running community — walkers welcome.', 'Started in 2022 with four people and now draws hundreds every Saturday. Free, no registration, all paces: you can walk 5K or run up to 15K, then stay for coffee.', 'Saturdays, early morning', 'Free', 'Just show up on a Saturday morning. Follow them on Instagram for the week''s meeting point.', null, '{Beginners,Free,Social}', true),
('urban-swaras-running-club', 'Urban Swaras Running Club', 'Running', 'Nairobi', 'Different venue each week', 'One of Nairobi''s longest-running clubs (since 2006), for every level.', 'A Saturday running club for beginners up to marathoners, with routes marked for different distances and a different venue around Nairobi each week.', 'Saturdays', 'Membership, or a guest fee per run', 'Check the website for this week''s run and join as a guest first.', 'https://www.urbanswaras.co.ke', '{Beginners,Marathon,Weekly}', true),
('nairobi-hash-house-harriers', 'Nairobi Hash House Harriers', 'Running', 'Nairobi', 'Different venue each run', 'Kenya''s oldest running club — fun runs with a social side.', 'Part of the worldwide Hash House Harriers: non-competitive runs that follow a marked trail, followed by plenty of socialising. Walkers and slow joggers fit right in.', 'Regular weekend runs', 'Small fee per run', 'Visit the website or email the club scribe to get on the mailing list for venues.', 'https://www.nhhh.co.ke', '{Social,Trail,All levels}', false),
('founders-running-club-nairobi', 'Founders Running Club Nairobi', 'Running', 'Nairobi', 'Karura Forest (Sigiria entrance)', 'Easy runs plus networking for founders, creatives and tech people.', 'Part of a global club in 45+ cities. Weekly easy runs in Karura Forest with pacers, then networking. Non-runners and beginners are welcome.', 'Weekly', 'Free', 'Show up at the next run; joining their WhatsApp group (on the website) gets you the announcements.', 'https://foundersrc.com', '{Networking,Tech,Beginners}', false),
('karura-running-club', 'Karura Running Club', 'Running', 'Nairobi', 'Karura Forest', 'Trail running on Karura Forest''s shaded paths.', 'A club built around trail running inside Karura Forest — softer ground, shade and loops for different distances.', 'Weekends', 'Check with the club', 'Search for them on Instagram and message for the next run.', null, '{Trail,Nature}', false),
('karen-track-and-fitness-club', 'Karen Track & Fitness Club', 'Running', 'Nairobi', 'Karen', 'A neighbourhood running club for Karen residents.', 'Runs around the leafy roads and trails of Karen — a good fit if you live nearby and want regular company.', 'Weekly', 'Check with the club', 'Contact the club for the current run days and meeting point.', null, '{Neighbourhood}', false),
('kitengela-mbuni-runners', 'Kitengela Mbuni Runners', 'Running', 'Kitengela', 'Kitengela', 'Wild, scenic trail runs on the Kitengela plains.', 'A Kitengela group that has mapped some of the most scenic trail routes around Nairobi. The venue for each week''s run goes out to members by email.', 'Weekly', 'Check with the club', 'Get in touch to join the mailing list for weekly venues.', null, '{Trail,Nature}', false),
-- Hiking & outdoors
('mountain-club-of-kenya', 'Mountain Club of Kenya', 'Hiking', 'Nairobi', 'Lang''ata, near Wilson Airport', 'Climbing and trekking club with deep knowledge of Kenya''s mountains.', 'Kenya''s classic mountaineering club, behind the well-known guides to Mount Kenya and Kilimanjaro. Members organise weekend climbing and trekking trips around the country.', 'Regular Tuesday evening meetings', 'Membership', 'Visit a club evening at the clubhouse to meet members.', null, '{Climbing,Mountains}', true),
('nature-kenya', 'Nature Kenya', 'Hiking', 'Nairobi', 'National Museums of Kenya', 'Nature walks and trips — open to non-members too.', 'Kenya''s oldest conservation society runs bird walks, nature walks and trips to places of environmental interest. Many activities are open to non-members.', 'Weekly walks and regular trips', 'Small fee; members pay less', 'Check the website for upcoming walks and trips.', 'https://naturekenya.org', '{Birding,Nature,Beginners}', false),
('lets-drift', 'Let''s Drift', 'Hiking', 'Nairobi', 'Hikes across Kenya', 'Hikes from easy forest walks up to Mount Kenya.', 'Started as a WhatsApp group and grew into one of Nairobi''s best-known hiking communities, with hikes for beginners all the way to summit trips.', 'Most weekends', 'Paid per trip (transport included)', 'Follow them on Instagram for the trip calendar and book a spot.', null, '{Beginners,Mountains,Weekend}', true),
('kwea-milele', 'Kwea Milele', 'Hiking', 'Nairobi', 'Hikes across Kenya', 'A hiking group going strong since 2009.', 'Started by friends with a hike up Mount Longonot in 2009, now organising regular hikes and camping trips out of Nairobi.', 'Weekends', 'Paid per trip', 'Follow them on social media for upcoming hikes.', null, '{Camping,Weekend}', false),
('serenity-social-club', 'Serenity Social Club', 'Hiking', 'Nairobi', 'Karura Forest, Ngong Hills and more', 'Slow walks and hikes to unplug and make real friends.', 'An "analog wellness" community: walks and hikes in places like Karura Forest and Ngong Hills, built around slowing down and meeting people away from phones.', 'Regular weekend walks', 'Varies by event', 'Join their WhatsApp community from their Instagram page.', null, '{Wellness,Beginners,Social}', false),
-- Cycling
('critical-mass-nairobi', 'Critical Mass Nairobi', 'Cycling', 'Nairobi', 'Nairobi CBD', 'Free monthly city ride for everyone with a bike.', 'Since 2014, a monthly community ride that makes cycling in Nairobi safer and more visible. Also runs Bike Trains for commuters, Kenya Cycling Women and Toto Mass family rides.', 'Monthly (usually the last Saturday)', 'Free', 'Bring a bike and join the next monthly ride — check their social media for the start point.', null, '{Free,Beginners,Family}', true),
('spin-kings-kenya', 'Spin Kings Kenya', 'Cycling', 'Nairobi', 'Nairobi', 'Group rides, long-distance tours and road-safety rides.', 'One of Nairobi''s most active cycling clubs, known for group fitness rides and long rides like Nairobi to Mombasa.', 'Weekends', 'Check with the club', 'Follow them on social media for the next group ride.', null, '{Fitness,Long rides}', false),
('pedalwise-cycling-club', 'Pedalwise Cycling Club', 'Cycling', 'Nairobi', 'Nairobi and beyond', 'Weekend leisure rides and bike tours.', 'A recreational club with hundreds of members riding every weekend around Nairobi, plus bike tours further away.', 'Saturdays or Sundays', 'Check with the club', 'Follow them on social media; rides are announced to members each week.', null, '{Leisure,Tours}', false),
('dada-rides', 'Dada Rides', 'Cycling', 'Nairobi', 'Nairobi CBD', 'A cycling community for women — any age, any speed.', 'Women-only rides for all levels, from first-timers to racers. Children can come along with a parent.', 'Regular rides', 'Free', 'Reach out on social media to join the next ride.', null, '{Women,Free,Beginners}', false),
-- Book clubs
('the-social-book-club', 'The Social Book Club', 'Book club', 'Nairobi', 'Different restaurants', 'Monthly book chats over food at a different restaurant each time.', 'A big, friendly book club that meets monthly at restaurants and cafés around Nairobi, with a mix of bestsellers and African writing.', 'Monthly', 'Ticket per meet-up', 'Register for the next meet-up through their Meetup page.', 'https://www.meetup.com/the-social-book-club/', '{Social,Monthly}', true),
('nairobi-book-love', 'Nairobi Book Love', 'Book club', 'Nairobi', 'Nairobi', 'An Instagram-born book club reading every genre.', 'Started in 2019 to read outside comfort zones — psychology, thrillers, sci-fi and more — with a podcast reviewing books and interviewing authors.', 'Monthly', 'Free', 'Follow them on Instagram for the next book and meet-up.', null, '{All genres}', false),
('soma-nami-books', 'Soma Nami Books', 'Book club', 'Nairobi', 'Nairobi', 'An African bookstore and café with its own book club.', 'A bookshop, coffee and wine bar focused on African writers, which hosts its own book club plus readings and community events. Also home of the Books and Wine Club.', 'Monthly', 'Free to join', 'Visit the shop or follow them on social media for book club dates.', null, '{African writers,Free}', false),
('roses-and-wine-romance-book-club', 'Roses & Wine Romance Book Club', 'Book club', 'Nairobi', 'Lavington', 'Romance novels by African writers, one evening a month.', 'A small, evening book club for romance readers, focusing on African authors. Seats are limited to about 15.', 'One Thursday evening a month', 'Ticket per meet-up', 'Fill in their short sign-up form, then get a ticket for the next meet-up.', null, '{Romance,Evening,Small group}', false),
('nakuru-readers-club', 'Nakuru Readers Club', 'Book club', 'Nakuru', 'Nakuru', 'Books, friendships and outings in Nakuru.', 'One of Nakuru''s active book clubs, mixing monthly reviews with social activities.', 'Monthly', 'Check with the club', 'Message them on social media for the next review meeting.', null, '{Social,Monthly}', false),
-- Tech communities
('gdg-nairobi', 'GDG Nairobi', 'Tech', 'Nairobi', 'Nairobi', 'Developer meetups, workshops and DevFest Nairobi.', 'Google Developer Group Nairobi runs talks, workshops, hackathons and the yearly DevFest for developers of every level.', 'Monthly events', 'Free', 'Join the chapter on their community page to get event invites.', 'https://gdg.community.dev/gdg-nairobi/', '{Developers,Free,Students}', true),
('python-nairobi', 'Python Nairobi', 'Tech', 'Nairobi', 'Nairobi', 'For anyone who codes — or wants to — in Python.', 'The Python user group for Nairobi: talks, study sessions and meetups for developers and learners.', 'Regular meetups', 'Free', 'Join the group on Meetup.', 'https://www.meetup.com/python-nairobi/', '{Developers,Free}', false),
('nairobi-js', 'Nairobi JS', 'Tech', 'Nairobi', 'Nairobi', 'The JavaScript community for web developers.', 'Meetups and active online channels for JavaScript and web developers in Nairobi.', 'Regular meetups', 'Free', 'Join the group on Meetup and their Slack.', 'https://www.meetup.com/nairobi-js/', '{Developers,Web,Free}', false),
('cloud-native-nairobi', 'Cloud Native Nairobi', 'Tech', 'Nairobi', 'Nairobi', 'Kubernetes, cloud and DevOps meetups.', 'The Nairobi chapter of the Cloud Native Computing Foundation community, for people working with cloud, containers and DevOps.', 'Regular meetups', 'Free', 'Join the chapter on the CNCF community site.', 'https://community.cncf.io/nairobi/', '{Cloud,DevOps,Free}', false),
('tech-sisters-kenya', 'Tech Sisters Kenya', 'Tech', 'Nairobi', 'Nairobi', 'Women growing careers in tech, together.', 'A community of over 1,800 women in tech with mentorship, structured learning and real projects.', 'Regular events', 'Free', 'Follow them on social media to join the community.', null, '{Women,Mentorship}', false),
-- Poetry & arts
('kwani-open-mic', 'Kwani? Open Mic', 'Poetry & arts', 'Nairobi', 'Nairobi', 'Nairobi''s long-running open mic for poetry, spoken word and music.', 'From the Kwani Trust literary network: monthly open mic nights where anyone can perform poetry, spoken word or music.', 'Monthly', 'Varies', 'Follow them on social media for the next open mic.', null, '{Open mic,Spoken word}', true),
('poetry-nights-nairobi', 'Poetry Nights Nairobi', 'Poetry & arts', 'Nairobi', 'Kilimani', 'Intimate poetry and music nights.', 'A live creative space founded by poet Tracy Wamarema, mixing poetry, music and honest conversations.', 'Regular evening shows', 'Ticketed', 'Follow them on social media for the next show.', null, '{Poetry,Evening}', false),
('cre8tive-spills', 'Cre8tive Spills', 'Poetry & arts', 'Nairobi', 'Nairobi', 'Home of Poetry Slam Africa and Poets You Should Know.', 'A creative collective behind the Poetry Slam Africa competition and the Poets You Should Know open mic.', 'Regular shows', 'Varies', 'Follow them on social media for open mics and slams.', null, '{Slam,Open mic}', false)
on conflict (slug) do nothing;
