-- TicketWave KE: Experiences (things to do any day) + multi-day events.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- 1) Events can have an end, e.g. a 4-day festival. Same text format as
--    "date", e.g. "Sun, Mar 07 - 8:00 PM" (time optional).
alter table public.events add column if not exists end_date text;

-- 2) Experiences: activities and places you can go to any day.
create table if not exists public.experiences (
  id           bigserial primary key,
  slug         text not null unique,
  name         text not null,
  category     text not null,
  activities   text[] not null default '{}',
  town         text not null,
  area         text,
  description  text,
  price_from   integer,            -- KSh; null = "check price"
  image_url    text,
  website      text,
  phone        text,
  open_hours   text,
  good_for     text[] not null default '{}',
  featured     boolean not null default false,
  status       text not null default 'approved' check (status in ('approved', 'hidden')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists experiences_town_idx on public.experiences (lower(town));
create index if not exists experiences_category_idx on public.experiences (category);

-- Anyone can see approved experiences; only admins (server, service role) write.
alter table public.experiences enable row level security;
drop policy if exists "Approved experiences are public" on public.experiences;
create policy "Approved experiences are public" on public.experiences
  for select using (status = 'approved');

-- 3) Starter list: well-known places across Kenya. Prices are left empty on
--    purpose (they change) — add them, photos and websites from Admin.
insert into public.experiences (slug, name, category, activities, town, area, description, good_for, featured) values
('gp-karting-nairobi', 'GP Karting', 'Adventure', '{Go-karting}', 'Nairobi', 'Carnivore Rd, off Lang''ata Rd', 'One of Kenya''s oldest go-kart tracks. Race your friends on the circuit with marshals on track; there are junior sessions for kids and a sports bar for after.', '{Friends,Kids,Groups}', true),
('splash-waterworld-nairobi', 'Splash Waterworld', 'Fun Parks', '{Water slides,Swimming}', 'Nairobi', 'Carnivore Rd, off Lang''ata Rd', 'Water slides and pools in Lang''ata, right next to GP Karting — easy to combine both in one day out.', '{Kids,Friends}', false),
('paintball-fury-karen', 'Paintball Fury', 'Adventure', '{Paintball}', 'Nairobi', 'Karen', 'Team paintball games in Karen with protective gear provided. A classic for birthdays, team building and friend groups.', '{Friends,Groups}', true),
('two-rivers-theme-park', 'Two Rivers Theme Park', 'Fun Parks', '{Rides,Games}', 'Nairobi', 'Two Rivers Mall, Limuru Rd', 'Outdoor rides and games at Two Rivers Mall — easy to pair with food, shopping or a movie.', '{Kids,Friends,Dates}', false),
('museum-of-illusions-nairobi', 'Museum of Illusions', 'Culture', '{Illusions,Photo spots}', 'Nairobi', 'Nairobi', 'Dozens of interactive rooms and setups that trick your eyes — made for fun photos and videos.', '{Friends,Dates,Kids}', true),
('karura-forest', 'Karura Forest', 'Nature', '{Cycling,Nature walk,Waterfall,Picnic}', 'Nairobi', 'Limuru Rd / Kiambu Rd', 'A big city forest with trails for walking, running and cycling, a waterfall, caves and picnic spots. Bikes can be hired inside.', '{Friends,Dates,Solo,Kids}', true),
('nairobi-national-park', 'Nairobi National Park', 'Wildlife', '{Game drive,Picnic}', 'Nairobi', 'Lang''ata Rd', 'The only national park in a capital city — lions, rhinos, giraffes and zebras with the Nairobi skyline behind them.', '{Friends,Kids,Groups}', false),
('nairobi-safari-walk', 'Nairobi Safari Walk', 'Wildlife', '{Nature walk,Animals}', 'Nairobi', 'Lang''ata Rd (KWS HQ)', 'A raised boardwalk where you can see many of Kenya''s animals up close in one short walk.', '{Kids}', false),
('giraffe-centre-nairobi', 'Giraffe Centre', 'Wildlife', '{Giraffe feeding}', 'Nairobi', 'Lang''ata / Karen', 'Feed endangered Rothschild giraffes from a raised platform — a favourite for photos.', '{Kids,Dates,Friends}', true),
('sheldrick-elephant-orphanage', 'Sheldrick Elephant Orphanage', 'Wildlife', '{Baby elephants}', 'Nairobi', 'Inside Nairobi National Park', 'Watch orphaned baby elephants at feeding time and learn how they are rescued and returned to the wild. Book ahead.', '{Kids,Friends}', false),
('ngong-hills-hike', 'Ngong Hills', 'Nature', '{Hiking}', 'Ngong', 'Ngong Hills Forest', 'A ridge hike over the famous seven hills with wide views of the Rift Valley and Nairobi. Go early and in a group.', '{Friends,Groups,Solo}', true),
('nairobi-arboretum', 'Nairobi Arboretum', 'Nature', '{Picnic,Nature walk}', 'Nairobi', 'Arboretum Dr, Kileleshwa', 'A quiet green park full of trees close to town — popular for picnics, photo shoots and walks.', '{Friends,Dates,Solo}', false),
('solar-ice-rink-panari', 'Ice skating at Panari', 'Fun Parks', '{Ice skating}', 'Nairobi', 'Panari Hotel, Mombasa Rd', 'Ice skating in Nairobi — skates are hired on site. Beginners welcome.', '{Friends,Dates,Kids}', false),
('nairobi-snake-park', 'Nairobi Snake Park', 'Wildlife', '{Reptiles}', 'Nairobi', 'National Museum, Museum Hill', 'Snakes, crocodiles, tortoises and lizards next to the National Museum.', '{Kids}', false),
('nairobi-national-museum', 'Nairobi National Museum', 'Culture', '{Museum,Gardens}', 'Nairobi', 'Museum Hill', 'Kenya''s history, culture, art and nature under one roof, with botanical gardens outside.', '{Kids,Solo,Groups}', false),
('oloolua-nature-trail', 'Oloolua Nature Trail', 'Nature', '{Nature walk,Waterfall,Picnic}', 'Nairobi', 'Karen', 'A shaded forest trail along a river in Karen with a small waterfall and cave.', '{Dates,Friends,Kids}', false),
('bomas-of-kenya', 'Bomas of Kenya', 'Culture', '{Traditional dance,Homesteads}', 'Nairobi', 'Forest Edge Rd, Lang''ata', 'Traditional dance performances and model homesteads from Kenya''s communities.', '{Kids,Groups}', false),
('kereita-forest-adventure', 'Kereita Forest Adventure Centre', 'Adventure', '{Ziplining,Archery,Paintball,Footgolf,Bike riding}', 'Kimende', 'Kereita Forest, Lari, Kiambu', 'Long ziplines over the Aberdare forest, plus archery, paintball, footgolf, biking and forest walks. About 1.5 hours from Nairobi.', '{Friends,Groups}', true),
('sagana-white-water-rafting', 'White-water rafting, Sagana', 'Adventure', '{Rafting,Kayaking}', 'Sagana', 'Tana River', 'Raft the rapids of the Tana River with a guide and full safety gear. A popular day trip from Nairobi.', '{Friends,Groups}', true),
('kiambethu-tea-farm', 'Kiambethu Tea Farm', 'Farm & Food', '{Tea tour,Lunch}', 'Limuru', 'Tigoni', 'Learn how tea is grown and made on a historic farm in the Limuru highlands, with lunch in the garden.', '{Dates,Groups}', false),
('hells-gate-national-park', 'Hell''s Gate National Park', 'Adventure', '{Cycling,Gorge hike,Rock climbing}', 'Naivasha', 'Lake Naivasha', 'Cycle among zebras and giraffes, then hike down into the gorge. One of the few parks you can explore on a bike.', '{Friends,Groups,Solo}', true),
('crescent-island-naivasha', 'Crescent Island', 'Wildlife', '{Walking safari,Boat ride}', 'Naivasha', 'Lake Naivasha', 'Take a boat across Lake Naivasha and walk among giraffes, zebras and wildebeest — no predators.', '{Kids,Dates,Friends}', false),
('mount-longonot', 'Mount Longonot', 'Nature', '{Hiking}', 'Naivasha', 'Longonot', 'A tough but rewarding hike up a dormant volcano, then around the crater rim. Start early and carry water.', '{Friends,Groups,Solo}', true),
('menengai-crater', 'Menengai Crater', 'Nature', '{Hiking,Viewpoint}', 'Nakuru', 'Menengai', 'One of the largest volcanic calderas in the world, with viewpoints and trails just outside Nakuru town.', '{Friends,Dates,Solo}', false),
('lake-nakuru-national-park', 'Lake Nakuru National Park', 'Wildlife', '{Game drive,Birdwatching}', 'Nakuru', 'Nakuru', 'Rhinos, lions, flamingos and viewpoints like Baboon Cliff, right next to Nakuru town.', '{Kids,Friends,Groups}', false),
('wild-waters-mombasa', 'Wild Waters', 'Fun Parks', '{Water slides,Bumper cars,Arcade}', 'Mombasa', 'Links Rd, Nyali', 'Mombasa''s big water park: slides, a lazy river, a toddler zone, bumper cars and an arcade, with a food court.', '{Kids,Friends}', true),
('haller-park-mombasa', 'Haller Park', 'Wildlife', '{Nature walk,Animals}', 'Mombasa', 'Bamburi, Mombasa–Malindi Rd', 'A former quarry turned into a nature park — giraffes, hippos, tortoises and crocodile feeding.', '{Kids,Dates}', false),
('mombasa-go-kart', 'Mombasa Go-Kart & Adventure Park', 'Adventure', '{Go-karting,Paintball,Ziplining,Mini golf}', 'Mombasa', 'North Coast', 'Go-karts, paintball, ziplining and mini golf in one park on Mombasa''s North Coast.', '{Friends,Kids,Groups}', true),
('fort-jesus-mombasa', 'Fort Jesus & Old Town', 'Culture', '{History,Walking tour}', 'Mombasa', 'Old Town', 'A 16th-century fort and museum, then the narrow streets, doors and food of Mombasa''s Old Town.', '{Friends,Solo,Kids}', false),
('mamba-village-mombasa', 'Mamba Village', 'Wildlife', '{Crocodiles,Horse riding}', 'Mombasa', 'Nyali', 'See crocodiles at feeding time and try horse or camel riding in Nyali.', '{Kids}', false),
('colobus-conservation-diani', 'Colobus Conservation', 'Wildlife', '{Eco-tour}', 'Diani', 'Diani Beach Rd', 'A guided forest walk to meet the colobus monkeys of Diani and learn how they are protected.', '{Kids,Solo}', false),
('kisite-mpunguti-marine-park', 'Kisite-Mpunguti Marine Park', 'Water & Beach', '{Snorkelling,Dolphins,Boat trip}', 'Shimoni', 'Wasini Island', 'A dhow trip to snorkel over coral reefs, with a good chance of seeing dolphins on the way.', '{Friends,Dates,Groups}', true),
('watamu-marine-park', 'Watamu Marine National Park', 'Water & Beach', '{Snorkelling,Glass-bottom boat}', 'Watamu', 'Watamu', 'Clear water and coral gardens for snorkelling or a glass-bottom boat ride.', '{Friends,Dates,Kids}', false),
('gede-ruins', 'Gede Ruins', 'Culture', '{History,Forest walk}', 'Watamu', 'Gede', 'The ruins of a Swahili town hidden in the forest — with monkeys watching from the trees.', '{Solo,Kids}', false),
('kisumu-impala-sanctuary', 'Kisumu Impala Sanctuary', 'Wildlife', '{Nature walk,Animals}', 'Kisumu', 'Lake Victoria shore', 'A small sanctuary by the lake with impalas roaming free and walking trails at sunset.', '{Kids,Dates}', false),
('dunga-beach-boat-ride', 'Boat ride from Dunga Beach', 'Water & Beach', '{Boat ride,Hippos,Fish lunch}', 'Kisumu', 'Dunga Beach', 'Take a boat out on Lake Victoria to spot hippos and birds, then eat fresh fish on the beach.', '{Friends,Dates,Groups}', true),
('kit-mikayi', 'Kit Mikayi', 'Culture', '{Rock formation,Hiking}', 'Kisumu', 'Kisumu–Bondo Rd', 'A giant stacked-rock formation with local legends, a short climb and great views.', '{Friends,Solo}', false),
('kakamega-forest', 'Kakamega Forest', 'Nature', '{Nature walk,Birdwatching,Sunrise hike}', 'Kakamega', 'Kakamega', 'Kenya''s only tropical rainforest — monkeys, birds and a sunrise hike to Lirhanda Hill.', '{Solo,Friends,Groups}', false),
('ol-pejeta-conservancy', 'Ol Pejeta Conservancy', 'Wildlife', '{Game drive,Chimpanzees,Rhinos}', 'Nanyuki', 'Nanyuki', 'Big game drives, a chimpanzee sanctuary and the last northern white rhinos, near Mount Kenya.', '{Friends,Kids,Groups}', false),
('ngare-ndare-forest', 'Ngare Ndare Forest', 'Adventure', '{Canopy walk,Waterfalls,Swimming}', 'Nanyuki', 'Timau', 'A treetop canopy walk and blue waterfall pools you can swim in, between Mount Kenya and Lewa.', '{Friends,Dates,Groups}', true),
('machakos-peoples-park', 'Machakos People''s Park', 'Fun Parks', '{Boat rides,Picnic,Games}', 'Machakos', 'Machakos', 'A big public park with a lake for boat rides, open lawns and play areas — busy and fun on weekends.', '{Kids,Friends,Groups}', false),
('fourteen-falls-thika', 'Fourteen Falls', 'Nature', '{Waterfall,Boat ride}', 'Thika', 'Athi River, near Thika', 'A wide waterfall on the Athi River — go after the rains for the best view.', '{Friends,Dates}', false),
('kitengela-hot-glass', 'Kitengela Hot Glass', 'Culture', '{Glass blowing,Art}', 'Kitengela', 'Kitengela', 'Watch artists blow recycled glass into art in a quirky studio and garden.', '{Dates,Solo,Kids}', false),
('kerio-view-iten', 'Kerio Valley View, Iten', 'Nature', '{Viewpoint,Running}', 'Iten', 'Iten', 'A clifftop view over the Kerio Valley in the Home of Champions, where world-class runners train.', '{Solo,Friends}', false)
on conflict (slug) do nothing;
