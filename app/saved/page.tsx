"use client";
import { FiHeart } from "react-icons/fi";
import { EventCard } from "@/components/EventCard";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getVisitorId, useEventSocial } from "@/lib/event-social";

type Event = {
  id: number;
  title: string;
  date: string;
  location: string;
  price: number;
  tag: string;
  image_url: string;
};

export default function SavedEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const { stats, liked, toggleLike } = useEventSocial(events.map((e) => e.id));

  useEffect(() => {
    (async () => {
      const { data: likes } = await supabase
        .from("event_reactions")
        .select("event_id")
        .eq("visitor_id", getVisitorId())
        .eq("reaction_type", "like");
      const ids = (likes || []).map((l: { event_id: number }) => l.event_id);
      if (ids.length) {
        const { data } = await supabase
          .from("events")
          .select("id, title, date, location, price, tag, image_url")
          .in("id", ids)
          .eq("status", "approved");
        setEvents(data || []);
      }
      setLoading(false);
    })();
  }, []);

  // Hide an event as soon as it's un-saved on this page.
  // (Until the like data has loaded, show everything.)
  const socialLoaded = Object.keys(stats).length > 0;
  const shown = socialLoaded ? events.filter((e) => liked.has(String(e.id))) : events;

  return (
    <div className="min-h-screen bg-white px-6 py-16">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Saved events</h1>
        <p className="text-gray-500 text-sm mb-10">
          Events you tapped the heart on. They&apos;re saved on this device and browser.
        </p>

        {loading && (
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto my-24" />
        )}

        {!loading && shown.length === 0 && (
          <div className="text-center py-24 border border-dashed border-gray-300 rounded-3xl">
            <FiHeart className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 font-semibold mb-1">No saved events yet</p>
            <p className="text-gray-500 text-sm mb-6">Tap the heart on any event to save it here.</p>
            <Link href="/events" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
              Browse events
            </Link>
          </div>
        )}

        {!loading && shown.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {shown.map((event) => (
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
        )}
      </div>
    </div>
  );
}
