"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { cleanEventDate, eventDateRange, eventImage, onEventImageError, priceLabel } from "@/lib/event-display";
import { useEventSocial } from "@/lib/event-social";
import { isEventUpcoming, parseEventDate, sortByEventDate } from "@/lib/event-dates";
import { LikeButton, GoingCount, WhatsAppButton } from "@/components/EventSocial";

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
};

const categories = ["All", "Music", "Tech", "Food", "Sports", "Art", "Comedy", "Networking", "Family", "Education", "Travel", "Movies"];
const areas = ["All Areas", "Nairobi", "Mombasa", "Kisumu", "Eldoret", "Nakuru", "Machakos"];
const timeFilters = ["Any Time", "Today", "This Weekend", "Next Week"];

const tagColors: Record<string, string> = {
  Music: "bg-green-600 text-white",
  Tech: "bg-purple-500 text-[#fff]",
  Food: "bg-orange-400 text-black",
  Sports: "bg-blue-400 text-[#fff]",
  Art: "bg-pink-400 text-[#fff]",
  Comedy: "bg-yellow-400 text-black",
  Networking: "bg-purple-400 text-[#fff]",
  Family: "bg-teal-500 text-[#fff]",
  Education: "bg-indigo-500 text-[#fff]",
  Travel: "bg-sky-500 text-[#fff]",
  Movies: "bg-fuchsia-500 text-[#fff]",
};

function matchesTimeFilter(dateStr: string, filter: string): boolean {
  if (filter === "Any Time") return true;
  const eventDate = parseEventDate(dateStr);
  if (!eventDate) return true;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const eventDay = new Date(eventDate);
  eventDay.setHours(0, 0, 0, 0);

  const diffDays = Math.round((eventDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (filter === "Today") return diffDays === 0;

  if (filter === "This Weekend") {
    const dayOfWeek = today.getDay();
    const daysUntilSat = (6 - dayOfWeek + 7) % 7;
    const daysUntilSun = (7 - dayOfWeek) % 7 || 7;
    return diffDays === daysUntilSat || diffDays === daysUntilSun || (diffDays >= 0 && diffDays <= daysUntilSun && dayOfWeek === 6);
  }

  if (filter === "Next Week") {
    return diffDays >= 7 && diffDays <= 14;
  }

  return true;
}

function EventsPageContent() {
  const searchParams = useSearchParams();
  const linkedCategory = searchParams.get("category");
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState(
    linkedCategory && categories.includes(linkedCategory) ? linkedCategory : "All"
  );
  const [activeArea, setActiveArea] = useState("All Areas");
  const [activeTime, setActiveTime] = useState("Any Time");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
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
    const matchArea = activeArea === "All Areas" || event.location.toLowerCase().includes(activeArea.toLowerCase());
    const matchTime = matchesTimeFilter(event.date, activeTime);
    const matchSearch =
      event.title.toLowerCase().includes(search.toLowerCase()) ||
      event.location.toLowerCase().includes(search.toLowerCase());
    return matchCategory && matchArea && matchTime && matchSearch;
  });

  async function handleShare(e: React.MouseEvent, event: Event) {
    e.preventDefault();
    e.stopPropagation();
    const shareUrl = window.location.origin + "/events/" + event.id;
    const shareText = "Check out " + event.title + " on " + cleanEventDate(event.date) + " at " + event.location + " — book your ticket on TicketWave KE!";

    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, text: shareText, url: shareUrl });
      } catch (err) {}
    } else {
      navigator.clipboard.writeText(shareText + " " + shareUrl);
      setCopiedId(event.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }

  return (
    <div className="min-h-screen bg-white">
      <section className="px-6 py-16 border-b border-gray-200 text-center">
        <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-4">
          All Events
        </span>
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-3 tracking-tight">
          What is Happening in Kenya
        </h1>
        <p className="text-gray-500 text-sm max-w-md mx-auto">
          Browse, filter and book tickets for the best events across the country
        </p>
        <Link href="/submit" className="inline-block mt-5 text-sm text-red-600 hover:underline">
          📸 Seen an event poster that&apos;s not here? Share it →
        </Link>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="relative mb-6">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">🔍</span>
          <input
            type="text"
            placeholder="Search events or locations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-full py-3.5 pl-11 pr-6 text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-red-600/50 transition"
          />
        </div>

        <div className="flex gap-2 flex-wrap mb-4">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={"px-4 py-1.5 rounded-full text-xs font-medium transition " +
                (activeCategory === cat
                  ? "bg-red-600 text-white"
                  : "border border-gray-200 text-gray-600 hover:text-gray-900")}>
              {cat}
            </button>
          ))}
        </div>

        <div className="flex gap-2 flex-wrap mb-4">
          {areas.map((area) => (
            <button
              key={area}
              onClick={() => setActiveArea(area)}
              className={"px-4 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1 " +
                (activeArea === area
                  ? "bg-green-600 text-white"
                  : "border border-gray-200 text-gray-600 hover:text-gray-900")}>
              📍 {area}
            </button>
          ))}
        </div>

        <div className="flex gap-2 flex-wrap mb-10">
          {timeFilters.map((tf) => (
            <button
              key={tf}
              onClick={() => setActiveTime(tf)}
              className={"px-4 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1 " +
                (activeTime === tf
                  ? "bg-gray-900 text-white"
                  : "border border-gray-200 text-gray-600 hover:text-gray-900")}>
              🕐 {tf}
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
            Showing <span className="text-red-600 font-semibold">{filtered.length}</span> events
          </p>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center py-24">
            <span className="text-5xl mb-4 block">🔍</span>
            <h3 className="text-gray-900 font-semibold mb-2">No events found</h3>
            <p className="text-gray-500 text-sm">Try a different search, category, area or time</p>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filtered.map((event) => (
              <Link
                href={"/events/" + event.id}
                key={event.id}
                className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:border-red-600/40 hover:shadow-md transition group cursor-pointer block">
                <div className="relative h-52 overflow-hidden">
                  <img
                    src={eventImage(event.image_url, event.tag)}
                    onError={onEventImageError(event.tag)}
                    alt={event.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <span className={"absolute top-3 left-3 text-xs font-bold px-3 py-1 rounded-full " + (tagColors[event.tag] || "bg-gray-400 text-black")}>
                    {event.tag}
                  </span>
                  <span className="absolute top-3 right-3 text-xs font-bold bg-white/90 backdrop-blur-sm text-red-600 px-3 py-1.5 rounded-full border border-red-600/30">
                    {priceLabel(event, "Free Entry")}
                  </span>
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="font-bold text-[#fff] text-base leading-snug drop-shadow-lg line-clamp-2">
                      {event.title}
                    </h3>
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-gray-400">📅</span>
                    <p className="text-xs text-gray-500">{eventDateRange(event.date, event.end_date)}</p>
                  </div>
                  <div className="flex items-center gap-1.5 mb-3">
                    <span className="text-gray-400">📍</span>
                    <p className="text-xs text-gray-500">{event.location}</p>
                  </div>
                  {(stats[String(event.id)]?.going || 0) > 0 && (
                    <div className="mb-3">
                      <GoingCount count={stats[String(event.id)]?.going || 0} />
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                    <div className="flex items-center gap-2">
                      <LikeButton
                        liked={liked.has(String(event.id))}
                        count={stats[String(event.id)]?.likes || 0}
                        onToggle={() => toggleLike(event.id)}
                      />
                      <WhatsAppButton event={event} />
                      <button
                        onClick={(e) => handleShare(e, event)}
                        className="flex items-center gap-1.5 text-xs text-gray-600 border border-gray-200 px-3 py-1.5 rounded-full hover:border-red-600/40 hover:text-red-600 transition">
                        {copiedId === event.id ? "Copied" : "Share"}
                      </button>
                    </div>
                    <span className="text-xs bg-red-600 text-white px-4 py-2 rounded-full font-bold">
                      View Details
                    </span>
                  </div>
                </div>
              </Link>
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
