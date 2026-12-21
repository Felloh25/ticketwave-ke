import { notFound } from "next/navigation";
import { cache } from "react";
import { EventDetail, type EventDetailData } from "@/components/EventDetail";
import { getSupabasePublic } from "@/lib/supabase-public";

// Built on the server (refreshed every 5 minutes) so the event's title,
// poster, date, place and description are in the page Google reads.
// Likes, reviews and "nearby" load in the browser afterwards.
export const revalidate = 300;

const getEvent = cache(async (id: string): Promise<EventDetailData | null> => {
  if (!/^\d+$/.test(id)) return null;
  const { data } = await getSupabasePublic()
    .from("events")
    .select("*")
    .eq("id", Number(id))
    .eq("status", "approved")
    .maybeSingle();
  return (data as EventDetailData) || null;
});

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getEvent(id);
  if (!event) notFound();
  return <EventDetail initialEvent={event} />;
}
