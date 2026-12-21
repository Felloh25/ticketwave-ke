import { getSupabasePublic } from "@/lib/supabase-public";
import { EXPERIENCE_COLUMNS, type Experience } from "@/lib/experiences";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import type { Collection, CollectionEvent } from "@/lib/collections";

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
