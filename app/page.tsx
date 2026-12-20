"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { cleanEventDate, eventDateRange, eventImage, isExternalSource, isFreeOwnEvent, onEventImageError, priceLabel } from "@/lib/event-display";
import { useEventSocial } from "@/lib/event-social";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { LikeButton, GoingCount, WhatsAppButton } from "@/components/EventSocial";
import { ExperienceCard } from "@/components/ExperienceCard";
import { EXPERIENCE_COLUMNS, type Experience } from "@/lib/experiences";

type Event = {
  id: string;
  title: string;
  description: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string;
  image_url: string;
  ticket_url: string | null;
  source: string | null;
};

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

const categories = [
  { name: "Music & Concerts", tag: "Music", emoji: "🎵", desc: "Live shows & festivals", color: "hover:border-red-600" },
  { name: "Tech & Hackathons", tag: "Tech", emoji: "💻", desc: "Meetups & build days", color: "hover:border-green-600" },
  { name: "Food & Drinks", tag: "Food", emoji: "🍔", desc: "Tastings & food fests", color: "hover:border-orange-400" },
  { name: "Sports & Fitness", tag: "Sports", emoji: "⚽", desc: "Games, runs & matches", color: "hover:border-blue-400" },
  { name: "Art & Culture", tag: "Art", emoji: "🎨", desc: "Exhibitions & heritage", color: "hover:border-pink-400" },
  { name: "Comedy & Theatre", tag: "Comedy", emoji: "🎭", desc: "Stand-up & stage plays", color: "hover:border-yellow-400" },
  { name: "Family & Kids", tag: "Family", emoji: "👨‍👩‍👧", desc: "Fun for all ages", color: "hover:border-green-600" },
  { name: "Education", tag: "Education", emoji: "📚", desc: "Workshops & talks", color: "hover:border-red-600" },
];

export default function Home() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const { stats, liked, toggleLike } = useEventSocial(events.map((e) => e.id));

  useEffect(() => {
    async function fetchEvents() {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) {
        console.error("Error:", error);
      } else {
        // Soonest upcoming events first.
        setEvents(sortByEventDate((data || []).filter((e) => isEventUpcoming(e))).slice(0, 6));
      }
      setLoading(false);
    }
    fetchEvents();
    supabase
      .from("experiences")
      .select(EXPERIENCE_COLUMNS)
      .eq("status", "approved")
      .eq("featured", true)
      .limit(12)
      .then(({ data }) => {
        // A different handful each visit
        const list = ((data || []) as Experience[]).sort(() => Math.random() - 0.5).slice(0, 4);
        setExperiences(list);
      });
  }, []);

  // Note: no auto-popup here on purpose — Google's OAuth verification review
  // flagged a delayed sign-up modal as putting the homepage "behind a login".

  return (
    <div className="flex flex-col bg-white">

      {/* HERO SECTION */}
      <section className="relative min-h-[90vh] flex flex-col items-center justify-center text-center px-6 overflow-hidden border-b border-gray-200">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 left-1/4 w-[300px] h-[300px] bg-green-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-8">
            Kenya&apos;s growing events platform
          </span>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight max-w-4xl leading-tight mb-6 text-gray-900">
            Discover Events.<br />
            <span className="text-red-600">Create Memories.</span>
          </h1>
          <p className="text-lg text-gray-600 max-w-xl mx-auto mb-10 leading-relaxed">
            Concerts, family days, hackathons, food festivals and more —
            discover events near you, for every age and every mood.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/this-weekend" className="bg-red-600 text-white px-8 py-3.5 rounded-full text-sm font-bold hover:bg-red-700 transition shadow-lg shadow-red-600/20">
              🔥 This Weekend
            </Link>
            <Link href="/events" className="border border-gray-300 text-gray-900 px-8 py-3.5 rounded-full text-sm font-semibold hover:border-gray-500 hover:bg-gray-50 transition">
              Browse Events
            </Link>
            <Link href="/register" className="border border-gray-300 text-gray-900 px-8 py-3.5 rounded-full text-sm font-semibold hover:border-gray-500 hover:bg-gray-50 transition">
              Sign Up 
            </Link>
          </div>
          <div className="flex flex-wrap gap-6 justify-center mt-12 text-xs text-gray-500 font-medium">
            <span className="flex items-center gap-1"><span className="text-red-600">✓</span> Free to browse</span>
            <span className="flex items-center gap-1"><span className="text-red-600">✓</span> Free event reservations</span>
            <span className="flex items-center gap-1"><span className="text-red-600">✓</span> New events daily</span>
          </div>
        </div>
      </section>

      {/* CATEGORIES SECTION */}
      <section className="px-6 py-20 w-full border-b border-gray-200">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-end justify-between mb-10">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">Browse by Category</h2>
              <p className="text-gray-500 text-sm">Something for everyone, every age</p>
            </div>
            <Link href="/events" className="text-sm font-medium text-red-600 hover:text-red-700 transition">
              See all →
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {categories.map((cat) => (
              <Link
                href={"/events?category=" + cat.tag}
                key={cat.name}
                className={"border border-gray-200 rounded-2xl p-5 hover:bg-gray-50 transition group bg-gray-50 " + cat.color}>
                <span className="text-3xl mb-3 block">{cat.emoji}</span>
                <h3 className="font-semibold text-sm mb-1 text-gray-900">{cat.name}</h3>
                <p className="text-xs text-gray-500">{cat.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* UPCOMING EVENTS SECTION */}
      <section className="px-6 py-20 w-full border-b border-gray-200">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-end justify-between mb-10">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">Upcoming Events</h2>
              <p className="text-gray-500 text-sm">Don&apos;t miss out on these experiences</p>
            </div>
            <Link href="/events" className="text-sm font-medium text-red-600 hover:text-red-700 transition">
              View all →
            </Link>
          </div>

          {loading && (
            <div className="text-center py-24">
              <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-gray-500 text-sm">Loading events...</p>
            </div>
          )}

          {!loading && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:border-red-600/40 hover:shadow-lg hover:shadow-red-600/5 transition group">
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={eventImage(event.image_url, event.tag)}
                    onError={onEventImageError(event.tag)}
                      alt={event.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500 brightness-90"
                    />
                    <span className={"absolute top-3 left-3 text-xs font-bold px-3 py-1 rounded-full " + (tagColors[event.tag] || "bg-gray-400 text-black")}>
                      {event.tag}
                    </span>
                    {isFreeOwnEvent(event) && (
                      <span className="absolute top-3 right-3 text-xs font-bold bg-red-600 text-white px-3 py-1 rounded-full">
                        Free
                      </span>
                    )}
                    <LikeButton
                      className="absolute bottom-3 right-3"
                      liked={liked.has(String(event.id))}
                      count={stats[String(event.id)]?.likes || 0}
                      onToggle={() => toggleLike(event.id)}
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-red-600 transition leading-snug">
                      {event.title}
                    </h3>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-gray-400">📅</span>
                      <p className="text-xs text-gray-500">{eventDateRange(event.date, event.end_date)}</p>
                    </div>
                    <div className="flex items-center gap-1.5 mb-3">
                      <span className="text-gray-400">📍</span>
                      <p className="text-xs text-gray-500">{event.location}</p>
                    </div>
                    <div className="flex items-center gap-2 mb-4">
                      <GoingCount count={stats[String(event.id)]?.going || 0} />
                      <WhatsAppButton event={event} />
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                      <span className="text-sm font-bold text-red-600">
                        {priceLabel(event)}
                      </span>
                      {event.ticket_url && /^https?:\/\//i.test(event.ticket_url) ? (
                        <a
                          href={event.ticket_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs bg-red-600 text-white px-4 py-2 rounded-full hover:bg-red-700 transition font-bold">
                          Get Ticket ↗
                        </a>
                      ) : !isExternalSource(event.source) && event.price === 0 ? (
                        <Link href={"/tickets?id=" + event.id} className="text-xs bg-red-600 text-white px-4 py-2 rounded-full hover:bg-red-700 transition font-bold">
                          Reserve
                        </Link>
                      ) : (
                        <Link href={"/events/" + event.id} className="text-xs border border-gray-200 text-gray-700 px-4 py-2 rounded-full hover:border-red-600/40 hover:text-red-600 transition font-bold">
                          View Details
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="text-center mt-12">
            <Link href="/events" className="border border-red-600/50 text-red-600 px-8 py-3 rounded-full text-sm font-semibold hover:bg-red-600 hover:text-white transition">
              View All Events
            </Link>
          </div>
        </div>
      </section>

      {/* THINGS TO DO ANY DAY */}
      {experiences.length > 0 && (
        <section className="px-6 py-20 w-full border-b border-gray-200">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-end justify-between mb-10">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">Things to do, any day</h2>
                <p className="text-gray-500 text-sm">No plans? Go-karting, hikes, water parks and more across Kenya</p>
              </div>
              <Link href="/experiences" className="text-sm font-medium text-red-600 hover:text-red-700 transition">
                See all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5">
              {experiences.map((x) => <ExperienceCard key={x.id} exp={x} />)}
            </div>
          </div>
        </section>
      )}

      {/* HOW IT WORKS SECTION */}
      <section className="px-6 py-20 w-full border-b border-gray-200">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">How it works</h2>
          <p className="text-gray-500 text-sm mb-14">Get your ticket in 3 simple steps</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {[
              { step: "01", title: "Browse Events", desc: "Explore events happening across Kenya filtered by category, date or location.", color: "text-red-600" },
              { step: "02", title: "Reserve Your Spot", desc: "Found something you love? Reserve your place at free events in a few taps.", color: "text-green-700" },
              { step: "03", title: "Show Up and Enjoy", desc: "Get your booking confirmation by email, show up and enjoy the experience.", color: "text-red-600" },
            ].map((item) => (
              <div key={item.step} className="flex flex-col items-center">
                <span className={"text-6xl font-bold mb-4 opacity-30 " + item.color}>{item.step}</span>
                <h3 className="text-lg font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed max-w-xs">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA SECTION */}
      <section className="relative px-6 py-24 flex flex-col items-center text-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-red-600/10 via-transparent to-green-600/10 pointer-events-none" />
        <div className="relative z-10">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-gray-900">
            Planning an event?
          </h2>
          <p className="text-gray-600 max-w-md mb-8 leading-relaxed">
            List your event on TicketWave KE and reach people across Kenya looking for their next experience.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link href="/planners" className="bg-red-600 text-white px-8 py-3.5 rounded-full text-sm font-bold hover:bg-red-700 transition shadow-lg shadow-red-600/20">
              Get Started as a Planner
            </Link>
            <Link href="/submit" className="border border-gray-300 text-gray-900 px-8 py-3.5 rounded-full text-sm font-semibold hover:border-gray-500 hover:bg-gray-50 transition">
              📸 Seen a poster? Share it
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}