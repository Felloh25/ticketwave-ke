import { HomeClient, type HomeEvent } from "@/components/HomeClient";
import { getSupabasePublic } from "@/lib/supabase-public";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { featuredFirst } from "@/lib/featured";
import { placeLabel } from "@/lib/event-display";
import { EXPERIENCE_COLUMNS, type Experience } from "@/lib/experiences";

// The homepage is built on the server (refreshed every 5 minutes) so the
// events are in the page itself: Google and link previews see them, and
// visitors don't wait for a second load.
export const revalidate = 300;

export default async function Home() {
  const db = getSupabasePublic();
  const [eventsRes, placesRes] = await Promise.all([
    db.from("events").select("*").eq("status", "approved").order("created_at", { ascending: false }).limit(200),
    db.from("experiences").select(EXPERIENCE_COLUMNS).eq("status", "approved"),
  ]);
  const upcoming = featuredFirst(sortByEventDate(((eventsRes.data || []) as HomeEvent[]).filter((e) => isEventUpcoming(e))));
  // First impressions: events with a real venue before "TBA" / online ones.
  const vague = (e: HomeEvent) => /^(Venue|Online event)/.test(placeLabel(e.location));
  const events = [...upcoming.filter((e) => !vague(e)), ...upcoming.filter(vague)].slice(0, 6);
  return <HomeClient initialEvents={events} places={(placesRes.data || []) as Experience[]} />;
}
