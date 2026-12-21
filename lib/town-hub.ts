// Everything happening in one town: events (this weekend + coming up), things
// to do and clubs. Used by the /<town> hub pages and the /towns index.
import { getSupabasePublic } from "@/lib/supabase-public";
import { CITIES, findCity, inCity, placeInCity, type City } from "@/lib/cities";
import { EXPERIENCE_COLUMNS, type Experience } from "@/lib/experiences";
import { CLUB_COLUMNS, type Club } from "@/lib/clubs";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { eventWeekendDay, weekendDays } from "@/lib/weekend";
import { featuredFirst } from "@/lib/featured";

export type HubEvent = {
  id: number;
  title: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string | null;
  image_url: string | null;
  source: string | null;
  ticket_url: string | null;
  featured_until?: string | null;
};

const EVENT_COLUMNS = "id, title, date, end_date, location, price, tag, image_url, source, ticket_url, featured_until";

async function loadAll() {
  const db = getSupabasePublic();
  const [ev, ex, cl] = await Promise.all([
    db.from("events").select(EVENT_COLUMNS).eq("status", "approved"),
    db.from("experiences").select(EXPERIENCE_COLUMNS).eq("status", "approved"),
    db.from("clubs").select(CLUB_COLUMNS).eq("status", "approved"),
  ]);
  return {
    events: ((ev.data || []) as HubEvent[]).filter((e) => isEventUpcoming(e)),
    places: (ex.data || []) as Experience[],
    clubs: (cl.data || []) as Club[],
  };
}

function forCity(all: Awaited<ReturnType<typeof loadAll>>, city: City) {
  const days = weekendDays();
  const events = featuredFirst(sortByEventDate(all.events.filter((e) => inCity(e.location, city))));
  const weekend = events.filter((e) => eventWeekendDay(e.date, days, e.end_date));
  const later = events.filter((e) => !weekend.includes(e));
  const places = all.places
    .filter((x) => placeInCity(x.town, x.area, city))
    .sort((a, b) => Number(!!b.image_url) - Number(!!a.image_url) || Number(b.featured) - Number(a.featured));
  const clubs = all.clubs
    .filter((c) => placeInCity(c.town, c.area, city))
    .sort((a, b) => Number(b.featured) - Number(a.featured));
  const cover = places.find((x) => x.image_url) || null;
  return { city, days, weekend, later, places, clubs, cover };
}

export async function townHub(slug: string) {
  const city = findCity(slug);
  if (!city) return null;
  return forCity(await loadAll(), city);
}

/** Every town with its counts and a cover photo, busiest first. */
export async function townsOverview() {
  const all = await loadAll();
  return CITIES.map((city) => {
    const h = forCity(all, city);
    return {
      slug: city.slug,
      name: city.name,
      events: h.weekend.length + h.later.length,
      weekend: h.weekend.length,
      places: h.places.length,
      clubs: h.clubs.length,
      image: h.cover?.image_url || null,
    };
  });
}

/** Towns with at least one event, place or club — empty towns are hidden. */
export async function activeTowns() {
  return (await townsOverview())
    .filter((t) => t.events + t.places + t.clubs > 0)
    .sort((a, b) => b.events + b.places + b.clubs - (a.events + a.places + a.clubs) || a.name.localeCompare(b.name));
}
