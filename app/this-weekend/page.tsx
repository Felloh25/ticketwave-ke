import type { Metadata } from "next";
import Link from "next/link";
import { getSupabasePublic } from "@/lib/supabase-public";
import { CITIES, findCity, inCity } from "@/lib/cities";
import { sortByEventDate } from "@/lib/event-dates";
import { cleanEventDate, eventDateRange, priceLabel } from "@/lib/event-display";
import { eventWeekendDay, weekendDays, weekendMessage, weekendRangeLabel } from "@/lib/weekend";
import { siteUrl } from "@/lib/ticket-code";
import { EventImg } from "@/components/EventImg";
import { WeekendShare } from "@/components/WeekendShare";

// "What's on this weekend" — built on the server so Google can read it
// (people search "things to do in Nairobi this weekend").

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
type MatchRow = { id: string; competition: string; competition_code: string; home_team: string; away_team: string; home_crest: string | null; away_crest: string | null; kickoff_at: string; status: string };
type MovieRow = { tmdb_id: number; title: string; poster_url: string | null; release_date: string | null };

const TOWN_CHIPS = ["nairobi", "mombasa", "kisumu", "nakuru", "eldoret", "machakos"];
const BIG_COMPS = ["PL", "CL"];

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ city?: string }> }): Promise<Metadata> {
  const { city: slug } = await searchParams;
  const city = slug ? findCity(slug) : undefined;
  const where = city ? city.name : "Kenya";
  const title = `Things to do this weekend in ${where}`;
  const description = `What's on in ${where} this weekend (${weekendRangeLabel(weekendDays())}): concerts, parties, campus events, big matches and new films. Updated daily.`;
  return {
    title,
    description,
    alternates: { canonical: city ? `/this-weekend?city=${city.slug}` : "/this-weekend" },
    openGraph: { title, description, url: "/this-weekend", images: ["/og-default.png"] },
  };
}

export default async function ThisWeekendPage({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city: slug } = await searchParams;
  const city = slug ? findCity(slug) : undefined;
  const days = weekendDays();
  const db = getSupabasePublic();

  const [evRes, mRes, mvRes] = await Promise.all([
    db.from("events").select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url").eq("status", "approved"),
    db
      .from("sports_matches")
      .select("id, competition, competition_code, home_team, away_team, home_crest, away_crest, kickoff_at, status")
      .gte("kickoff_at", days[0].key + "T00:00:00+03:00")
      .lte("kickoff_at", days[days.length - 1].key + "T23:59:59+03:00")
      .order("kickoff_at", { ascending: true }),
    db.from("movies").select("tmdb_id, title, poster_url, release_date").eq("status", "now_showing").order("release_date", { ascending: false }).limit(6),
  ]);

  const events = sortByEventDate(
    ((evRes.data || []) as Row[]).filter((e) => eventWeekendDay(e.date, days, e.end_date) && (!city || inCity(e.location, city)))
  );
  const allMatches = (mRes.data || []) as MatchRow[];
  const matches = [
    ...allMatches.filter((m) => BIG_COMPS.includes(m.competition_code)),
    ...allMatches.filter((m) => !BIG_COMPS.includes(m.competition_code)),
  ].slice(0, 8).sort((a, b) => a.kickoff_at.localeCompare(b.kickoff_at));
  const movies = ((mvRes.data || []) as MovieRow[]).filter((m) => m.poster_url);

  const site = siteUrl();
  const message = weekendMessage({ site, days, events, matches, cityName: city?.name });
  const pageUrl = `${site}/this-weekend${city ? `?city=${city.slug}` : ""}`;

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200 px-6 py-16 text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-6">
            {weekendRangeLabel(days)}
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-3">
            This weekend in {city ? city.name : "Kenya"}
          </h1>
          <p className="text-gray-600 max-w-xl mx-auto mb-8">
            {events.length > 0
              ? `${events.length} event${events.length === 1 ? "" : "s"}${matches.length ? `, ${matches.length} big match${matches.length === 1 ? "" : "es"}` : ""} and what's new at the cinema. Plan it, then send it to the group chat.`
              : "Big matches, new films, and events as they get added. Send it to the group chat."}
          </p>
          <WeekendShare message={message} url={pageUrl} />
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex flex-wrap gap-2 mb-10">
          <Link
            href="/this-weekend"
            className={"px-4 py-2 rounded-full text-sm border transition " + (!city ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600 hover:text-gray-900")}>
            All of Kenya
          </Link>
          {TOWN_CHIPS.map((s) => {
            const c = findCity(s)!;
            return (
              <Link
                key={s}
                href={`/this-weekend?city=${s}`}
                className={"px-4 py-2 rounded-full text-sm border transition " + (city?.slug === s ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600 hover:text-gray-900")}>
                {c.name}
              </Link>
            );
          })}
        </div>

        {events.length === 0 && (
          <div className="text-center py-14 border border-dashed border-gray-300 rounded-3xl mb-12">
            <p className="text-4xl mb-3">🗓️</p>
            <p className="text-gray-900 font-semibold mb-1">No events listed for this weekend{city ? ` in ${city.name}` : ""} yet</p>
            <p className="text-gray-500 text-sm mb-6">New events are added every day. Hosting something? List it for free.</p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link href="/events" className="border border-gray-200 text-gray-900 px-6 py-3 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
                All upcoming events
              </Link>
              <Link href="/submit" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
                📸 Share a poster
              </Link>
            </div>
          </div>
        )}

        {days.map((d) => {
          const list = events.filter((e) => eventWeekendDay(e.date, days, e.end_date)?.key === d.key);
          if (!list.length) return null;
          return (
            <section key={d.key} className="mb-12">
              <h2 className="text-xl font-bold text-gray-900 mb-5">{d.label}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {list.map((e) => (
                  <Link
                    key={e.id}
                    href={"/events/" + e.id}
                    className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden hover:border-red-600/40 transition group block">
                    <div className="relative h-44 overflow-hidden">
                      <EventImg src={e.image_url} tag={e.tag} alt={e.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                      <span className="absolute top-3 right-3 text-xs font-bold bg-black/70 text-[#fff] px-3 py-1 rounded-full">{priceLabel(e)}</span>
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-red-600 transition">{e.title}</h3>
                      <p className="text-xs text-gray-500 mb-1">
                        {e.end_date ? "📅 " + eventDateRange(e.date, e.end_date) : "🕐 " + (cleanEventDate(e.date).split(" - ")[1] || "Time TBA")}
                      </p>
                      <p className="text-xs text-gray-500">📍 {e.location}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}

        {matches.length > 0 && (
          <section className="mb-12">
            <div className="flex items-end justify-between mb-5">
              <h2 className="text-xl font-bold text-gray-900">⚽ Big matches this weekend</h2>
              <Link href="/sports" className="text-sm text-red-600 hover:underline">All fixtures →</Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {matches.map((m) => (
                <div key={m.id} className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3">
                  <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
                    <span className="text-sm text-gray-900 font-medium truncate">{m.home_team}</span>
                    {m.home_crest && <img src={m.home_crest} alt="" className="w-6 h-6 object-contain" />}
                  </div>
                  <div className="w-24 text-center flex-shrink-0">
                    <span className="block text-xs font-semibold text-red-600">
                      {new Date(m.kickoff_at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true })}
                    </span>
                    <span className="block text-[10px] text-gray-500 truncate">{m.competition}</span>
                  </div>
                  <div className="flex-1 flex items-center gap-2 min-w-0">
                    {m.away_crest && <img src={m.away_crest} alt="" className="w-6 h-6 object-contain" />}
                    <span className="text-sm text-gray-900 font-medium truncate">{m.away_team}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {movies.length > 0 && (
          <section className="mb-12">
            <div className="flex items-end justify-between mb-5">
              <h2 className="text-xl font-bold text-gray-900">🎬 At the cinema</h2>
              <Link href="/movies" className="text-sm text-red-600 hover:underline">All movies →</Link>
            </div>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
              {movies.map((m) => (
                <Link key={m.tmdb_id} href="/movies" className="group block">
                  <div className="aspect-[2/3] rounded-xl overflow-hidden bg-gray-100 mb-2">
                    <img src={m.poster_url!} alt={m.title + " poster"} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  </div>
                  <p className="text-xs text-gray-900 font-medium line-clamp-2">{m.title}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="text-xs text-gray-500">
          Looking further ahead? <Link href="/events" className="text-red-600 hover:underline">See all upcoming events</Link> or browse by town:{" "}
          {CITIES.slice(0, 8).map((c, i) => (
            <span key={c.slug}>
              {i > 0 && " · "}
              <Link href={`/events/in/${c.slug}`} className="hover:text-gray-900">{c.name}</Link>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
