"use client";
import type { IconType } from "react-icons";
import { GiAirplane, GiFamilyHouse, GiKnifeFork, GiSoccerBall, GiTheaterCurtains, GiThreeFriends } from "react-icons/gi";
import { FiBookOpen, FiCamera, FiFeather, FiFilm, FiGrid, FiMonitor, FiMusic, FiSearch, FiStar } from "react-icons/fi";
import { EventCard } from "@/components/EventCard";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useEventSocial } from "@/lib/event-social";
import { isEventUpcoming, parseEventDate, sortByEventDate } from "@/lib/event-dates";
import { isFeatured } from "@/lib/featured";

type Event = {
  id: number;
  title: string;
  description: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string;
  image_url: string;
  status: string;
  featured_until?: string | null;
};

const categories: { name: string; label: string; icon: IconType }[] = [
  { name: "All", label: "All", icon: FiGrid },
  { name: "Music", label: "Concerts & Parties", icon: FiMusic },
  { name: "Comedy", label: "Comedy & Theatre", icon: GiTheaterCurtains },
  { name: "Food", label: "Food & Drink", icon: GiKnifeFork },
  { name: "Art", label: "Arts & Culture", icon: FiFeather },
  { name: "Sports", label: "Sports & Fitness", icon: GiSoccerBall },
  { name: "Tech", label: "Tech", icon: FiMonitor },
  { name: "Networking", label: "Networking", icon: GiThreeFriends },
  { name: "Family", label: "Family & Kids", icon: GiFamilyHouse },
  { name: "Education", label: "Education", icon: FiBookOpen },
  { name: "Travel", label: "Travel & Outdoors", icon: GiAirplane },
  { name: "Movies", label: "Movie Nights", icon: FiFilm },
];
const areas = ["All of Kenya", "Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Machakos", "Naivasha", "Thika", "Diani", "Kilifi", "Nyeri", "Kiambu"];
const timeFilters = [
  { id: "Any Time", label: "All dates" },
  { id: "Today", label: "Today" },
  { id: "Tonight", label: "Tonight" },
  { id: "This Weekend", label: "This weekend" },
  { id: "Next 7 Days", label: "Next 7 days" },
];

function dayDiff(d: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  return Math.round((day.getTime() - today.getTime()) / 86400000);
}

function matchesTimeFilter(dateStr: string, filter: string): boolean {
  if (filter === "Any Time") return true;
  const eventDate = parseEventDate(dateStr);
  if (!eventDate) return false;
  const diffDays = dayDiff(eventDate);

  if (filter === "Today") return diffDays <= 0;
  if (filter === "Tonight") return diffDays <= 0 && eventDate.getHours() >= 17;
  if (filter === "This Weekend") {
    const dow = new Date().getDay(); // 0 Sun … 6 Sat
    const toSun = dow === 0 ? 0 : 7 - dow;
    const fromFri = dow === 0 ? -2 : dow === 6 ? -1 : 5 - dow;
    return diffDays >= Math.max(fromFri, 0) && diffDays <= toSun;
  }
  if (filter === "Next 7 Days") return diffDays <= 7;
  return true;
}

/** Heading for a day of events: "Today", "Tomorrow", "Saturday, 26 Dec". */
function dayHeading(dateStr: string): string {
  const d = parseEventDate(dateStr);
  if (!d) return "Date to be announced";
  const diff = dayDiff(d);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
}

function EventsPageContent() {
  const searchParams = useSearchParams();
  const linkedCategory = searchParams.get("category");
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState(
    linkedCategory && categories.some((c) => c.name === linkedCategory) ? linkedCategory : "All"
  );
  const [activeArea, setActiveArea] = useState("All of Kenya");
  const [activeTime, setActiveTime] = useState("Any Time");
  const [search, setSearch] = useState("");
  const { stats, liked, toggleLike } = useEventSocial(events.map((e) => e.id));

  useEffect(() => {
    async function fetchEvents() {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Error:", error);
      } else {
        // Hide events that are over and show the soonest first.
        setEvents(sortByEventDate((data || []).filter((e) => isEventUpcoming(e))));
      }
      setLoading(false);
    }
    fetchEvents();
  }, []);

  const filtered = events.filter((event) => {
    const matchCategory = activeCategory === "All" || event.tag === activeCategory;
    const matchArea = activeArea === "All of Kenya" || event.location.toLowerCase().includes(activeArea.toLowerCase());
    const matchTime = matchesTimeFilter(event.date, activeTime);
    const matchSearch =
      event.title.toLowerCase().includes(search.toLowerCase()) ||
      event.location.toLowerCase().includes(search.toLowerCase());
    return matchCategory && matchArea && matchTime && matchSearch;
  });

  // Category counts follow the place/time/search filters, like the tiles say
  const countFor = (cat: string) =>
    events.filter(
      (e) =>
        (cat === "All" || e.tag === cat) &&
        (activeArea === "All of Kenya" || e.location.toLowerCase().includes(activeArea.toLowerCase())) &&
        matchesTimeFilter(e.date, activeTime) &&
        (e.title.toLowerCase().includes(search.toLowerCase()) || e.location.toLowerCase().includes(search.toLowerCase()))
    ).length;

  // Group the (date-sorted) results under day headings
  const groups: { heading: string; items: Event[] }[] = [];
  for (const e of filtered) {
    const h = dayHeading(e.date);
    const last = groups[groups.length - 1];
    if (last && last.heading === h) last.items.push(e);
    else groups.push({ heading: h, items: [e] });
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-10">
        {/* Search panel */}
        <div className="bg-gray-50 border border-gray-200 rounded-[20px] p-5 md:p-6 mb-4 shadow-[0_2px_6px_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.2)]">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-2 mb-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight">Things to do in Kenya</h1>
              <p className="text-gray-500 text-sm">Concerts, parties, comedy, food, sports and more — updated every day</p>
            </div>
            <Link href="/submit" className="text-sm text-red-600 hover:underline whitespace-nowrap"><FiCamera className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Share an event poster →</Link>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
              <input
                type="text"
                placeholder="Search events, artists or venues…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-full py-3 pl-11 pr-5 text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-red-600/50 transition"
              />
            </div>
            <select
              value={activeArea}
              onChange={(e) => setActiveArea(e.target.value)}
              aria-label="Town"
              className="bg-white border border-gray-200 rounded-full py-3 px-5 text-gray-900 text-sm focus:outline-none focus:border-red-600/50 sm:w-52">
              {areas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Category tiles with counts */}
        <div className="bg-gray-50 border border-gray-200 rounded-[20px] p-4 md:p-5 mb-4 shadow-[0_2px_6px_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.2)]">
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-x-2 gap-y-4">
            {categories.map((c) => {
              const n = loading ? 0 : countFor(c.name);
              const active = activeCategory === c.name;
              return (
                <button
                  key={c.name}
                  onClick={() => setActiveCategory(c.name)}
                  className={"flex flex-col items-center gap-1.5 group " + (!active && n === 0 && !loading ? "opacity-40" : "")}>
                  <span className={"relative w-12 h-12 rounded-2xl flex items-center justify-center text-2xl transition " +
                    (active ? "bg-red-600 ring-2 ring-red-600 ring-offset-2 ring-offset-gray-50" : "bg-white border border-gray-200 group-hover:border-red-600/40")}>
                    <c.icon className="w-6 h-6" aria-hidden="true" />
                    {!loading && n > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-gray-900 text-white text-[10px] font-bold flex items-center justify-center">
                        {n}
                      </span>
                    )}
                  </span>
                  <span className={"text-[11px] leading-tight text-center font-semibold " + (active ? "text-gray-900" : "text-gray-600")}>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick time filters */}
        <div className="flex gap-2 overflow-x-auto pb-1 mb-8 -mx-4 px-4 sm:mx-0 sm:px-0">
          {timeFilters.map((tf) => (
            <button
              key={tf.id}
              onClick={() => setActiveTime(tf.id)}
              className={"px-4 py-2 rounded-full text-sm font-semibold transition whitespace-nowrap " +
                (activeTime === tf.id
                  ? "bg-gray-900 text-white"
                  : "bg-gray-50 border border-gray-200 text-gray-700 hover:border-red-600/40")}>
              {tf.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="text-center py-24">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-500 text-sm">Loading events...</p>
          </div>
        )}

        {!loading && (
          <p className="text-gray-500 text-sm mb-6">
            <span className="text-red-600 font-semibold">{filtered.length}</span> event{filtered.length === 1 ? "" : "s"}
            {activeArea !== "All of Kenya" ? " in " + activeArea : " across Kenya"}
          </p>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center py-24">
            <FiSearch className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
            <h3 className="text-gray-900 font-semibold mb-2">No events found</h3>
            <p className="text-gray-500 text-sm">Try a different search, category, area or time</p>
          </div>
        )}

        {!loading && filtered.some((e) => isFeatured(e)) && (
          <section className="mb-10 rounded-[22px] border border-[#facc15]/40 bg-[#facc15]/[0.06] p-4 md:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-4">
              <FiStar className="text-[#facc15]" aria-hidden="true" /> Featured
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.filter((e) => isFeatured(e)).slice(0, 6).map((event) => (
                <EventCard
                  key={"f" + event.id}
                  event={event}
                  liked={liked.has(String(event.id))}
                  likes={stats[String(event.id)]?.likes || 0}
                  going={stats[String(event.id)]?.going || 0}
                  onToggleLike={() => toggleLike(event.id)}
                />
              ))}
            </div>
          </section>
        )}

        {!loading && filtered.length > 0 && (
          <div className="flex flex-col gap-10">
            {groups.map((g) => (
              <section key={g.heading}>
                <h2 className="flex items-baseline gap-2 text-lg font-bold text-gray-900 mb-4">
                  {g.heading}
                  <span className="text-sm font-medium text-gray-500">· {g.items.length} event{g.items.length === 1 ? "" : "s"}</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {g.items.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      liked={liked.has(String(event.id))}
                      likes={stats[String(event.id)]?.likes || 0}
                      going={stats[String(event.id)]?.going || 0}
                      onToggleLike={() => toggleLike(event.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// useSearchParams (for links like /events?category=Music) needs a Suspense
// boundary in this version of Next.js.
export default function EventsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <EventsPageContent />
    </Suspense>
  );
}
