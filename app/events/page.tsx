import { EventsBrowser, type BrowseEvent } from "@/components/EventsBrowser";
import { getSupabasePublic } from "@/lib/supabase-public";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";

// Built on the server so every upcoming event is in the page Google reads.
// Links like /events?category=Music open on that category.
export default async function EventsPage({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const { category } = await searchParams;
  const { data } = await getSupabasePublic()
    .from("events")
    .select("*")
    .eq("status", "approved")
    .order("created_at", { ascending: false });
  const events = sortByEventDate(((data || []) as BrowseEvent[]).filter((e) => isEventUpcoming(e)));
  return <EventsBrowser initialEvents={events} linkedCategory={typeof category === "string" ? category : null} />;
}
