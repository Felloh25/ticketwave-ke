import { getSupabasePublic } from "@/lib/supabase-public";
import { EXPERIENCE_COLUMNS, type Experience } from "@/lib/experiences";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { COLLECTIONS, type Collection, type CollectionEvent } from "@/lib/collections";
import { isAvatarImage } from "@/lib/event-display";

/** Upcoming events and places that belong in a collection. */
export async function collectionItems(c: Collection, limitEvents = 60) {
  const db = getSupabasePublic();
  const [evRes, expRes] = await Promise.all([
    db.from("events").select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url, description").eq("status", "approved"),
    db.from("experiences").select(EXPERIENCE_COLUMNS).eq("status", "approved"),
  ]);
  const events = sortByEventDate(((evRes.data || []) as CollectionEvent[]).filter((e) => isEventUpcoming(e) && c.event(e))).slice(0, limitEvents);
  const places = ((expRes.data || []) as Experience[])
    .filter((x) => c.place(x))
    .sort((a, b) => Number(!!b.image_url) - Number(!!a.image_url) || Number(b.featured) - Number(a.featured));
  return { events, places };
}

export type CollectionCover = { slug: string; count: number; image: string | null; credit: string | null };

const realPoster = (url: string | null | undefined) =>
  !!url && /^https?:\/\//i.test(url.trim()) && !isAvatarImage(url);

/**
 * One cover photo and a count for every collection, from a single fetch.
 * Places with real photos come first (they crop nicely), then event posters.
 * Each collection gets a different photo where possible.
 */
export async function collectionCovers(): Promise<CollectionCover[]> {
  const db = getSupabasePublic();
  const [evRes, expRes] = await Promise.all([
    db.from("events").select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url, description").eq("status", "approved"),
    db.from("experiences").select(EXPERIENCE_COLUMNS).eq("status", "approved"),
  ]);
  const allEvents = ((evRes.data || []) as CollectionEvent[]).filter((e) => isEventUpcoming(e));
  const allPlaces = (expRes.data || []) as Experience[];
  const used = new Set<string>();
  return COLLECTIONS.map((c) => {
    const events = sortByEventDate(allEvents.filter((e) => c.event(e)));
    const places = allPlaces
      .filter((x) => c.place(x))
      .sort((a, b) => Number(b.featured) - Number(a.featured));
    // Best first: chosen places, other places with photos, then event
    // posters whose title fits the list (a "DJ night" for Nightlife), then
    // any other poster from a non-university source, then anything.
    const chosen = (c.coverPlaces || [])
      .map((n) => allPlaces.find((x) => x.name === n))
      .filter((x): x is Experience => !!x && realPoster(x.image_url));
    const posters = events.filter((e) => realPoster(e.image_url));
    const fits = posters.filter((e) => c.coverWords?.test(e.title));
    const notCampus = posters.filter((e) => !/universit|college|student/i.test(`${e.title} ${e.location}`));
    const options: { image: string; credit: string | null }[] = [
      ...chosen.map((x) => ({ image: x.image_url!, credit: x.image_credit || null })),
      ...places.filter((x) => realPoster(x.image_url)).map((x) => ({ image: x.image_url!, credit: x.image_credit || null })),
      ...fits.map((e) => ({ image: e.image_url!, credit: null })),
      ...(c.slug === "campus-and-careers" ? [] : notCampus).map((e) => ({ image: e.image_url!, credit: null })),
      ...posters.map((e) => ({ image: e.image_url!, credit: null })),
    ];
    const pick = options.find((o) => !used.has(o.image)) || options[0] || null;
    if (pick) used.add(pick.image);
    return { slug: c.slug, count: events.length + places.length, image: pick?.image || null, credit: pick?.credit || null };
  });
}
