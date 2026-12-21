import { FiMapPin } from "react-icons/fi";
import type { Metadata } from "next";
import { EventCard } from "@/components/EventCard";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupabasePublic } from "@/lib/supabase-public";
import { CITIES, findCity, inCity } from "@/lib/cities";
import { activeTowns } from "@/lib/town-hub";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";

// Server-rendered "Events in <town>" pages, so Google can read the list for
// searches like "events in Kisumu this weekend". Rebuilt every 30 minutes.
export const revalidate = 1800;

export function generateStaticParams() {
  return CITIES.map((c) => ({ city: c.slug }));
}

type Row = {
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
};

async function cityEvents(slug: string) {
  const city = findCity(slug);
  if (!city) return null;
  const { data } = await getSupabasePublic()
    .from("events")
    .select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url")
    .eq("status", "approved");
  const rows = ((data || []) as Row[]).filter((e) => inCity(e.location, city) && isEventUpcoming(e));
  return { city, events: sortByEventDate(rows) };
}

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city: slug } = await params;
  const city = findCity(slug);
  if (!city) return { title: "Events" };
  const title = `Events in ${city.name} — concerts, parties & things to do`;
  const description = `Upcoming events in ${city.name}, Kenya: concerts, parties, festivals, campus events, comedy, sports and more. Updated daily on TicketWave KE.`;
  return {
    title,
    description,
    alternates: { canonical: `/events/in/${city.slug}` },
    openGraph: { title, description, url: `/events/in/${city.slug}`, images: ["/og-default.png"] },
  };
}

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const { city: slug } = await params;
  const result = await cityEvents(slug);
  if (!result) notFound();
  const { city, events } = result;

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200 px-6 py-16 text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-6">
            {city.name}
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-3">Events in {city.name}</h1>
          <p className="text-gray-600 max-w-xl mx-auto">
            Concerts, parties, campus events, sports and more coming up in {city.name}. Updated every day.
          </p>
          <Link href={`/${city.slug}`} className="inline-block mt-5 text-sm font-semibold text-red-600 hover:underline">
            See everything in {city.name}: places to go and clubs too →
          </Link>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-10">
        {events.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-gray-300 rounded-3xl mb-10">
            <FiMapPin className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 font-semibold mb-1">No upcoming events in {city.name} yet</p>
            <p className="text-gray-500 text-sm mb-6">New events are added daily. Hosting something here? List it for free.</p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link href="/events" className="border border-gray-200 text-gray-900 px-6 py-3 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
                All events in Kenya
              </Link>
              <Link href="/planners" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
                List your event
              </Link>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-6">
              <span className="text-red-600 font-semibold">{events.length}</span> upcoming event{events.length === 1 ? "" : "s"} in {city.name}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mb-12">
              {events.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          </>
        )}

        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 mb-4">Other towns</h2>
        <div className="flex flex-wrap gap-2">
          {(await activeTowns()).filter((c) => c.slug !== city.slug).map((c) => (
            <Link
              key={c.slug}
              href={`/${c.slug}`}
              className="px-4 py-2 rounded-full text-sm border border-gray-200 text-gray-600 hover:text-gray-900 hover:border-gray-300 transition">
              {c.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
