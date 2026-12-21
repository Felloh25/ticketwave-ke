"use client";
import { FiCamera, FiTag, FiUsers, FiZap } from "react-icons/fi";
import { EventCard } from "@/components/EventCard";
import { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { hasAccountHint } from "@/lib/account-hint";
import { useEventSocial } from "@/lib/event-social";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { featuredFirst } from "@/lib/featured";
import { ExperienceCard } from "@/components/ExperienceCard";
import { ExperienceShowcase } from "@/components/ExperienceShowcase";
import { CollectionTiles } from "@/components/CollectionTiles";
import { TownStrip } from "@/components/TownPicker";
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
  featured_until?: string | null;
};

export default function Home() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [showcase, setShowcase] = useState<Experience[]>([]);
  // "in" = signed in, "known" = has an account on this device, "new" = show Sign Up.
  const [visitor, setVisitor] = useState<"unknown" | "in" | "known" | "new">("unknown");
  const { stats, liked, toggleLike } = useEventSocial(events.map((e) => e.id));

  useEffect(() => {
    // Fires straight away with the current session, then on every change.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setVisitor(session?.user ? "in" : hasAccountHint() ? "known" : "new");
    });
    return () => listener.subscription.unsubscribe();
  }, []);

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
        setEvents(featuredFirst(sortByEventDate((data || []).filter((e) => isEventUpcoming(e)))).slice(0, 6));
      }
      setLoading(false);
    }
    fetchEvents();
    supabase
      .from("experiences")
      .select(EXPERIENCE_COLUMNS)
      .eq("status", "approved")
      .then(({ data }) => {
        // A different mix each visit: featured places with photos in the
        // slider, other places with photos as cards underneath.
        const all = ((data || []) as Experience[]).sort(() => Math.random() - 0.5);
        const withPhoto = all.filter((x) => x.image_url);
        const slides = [...withPhoto.filter((x) => x.featured), ...withPhoto.filter((x) => !x.featured)].slice(0, 6);
        setShowcase(slides);
        setExperiences(withPhoto.filter((x) => !slides.includes(x)).slice(0, 4));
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
              <FiZap className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />This Weekend
            </Link>
            <Link href="/events" className="border border-gray-300 text-gray-900 px-8 py-3.5 rounded-full text-sm font-semibold hover:border-gray-500 hover:bg-gray-50 transition">
              Browse Events
            </Link>
            {visitor === "new" && (
              <Link href="/register" className="border border-gray-300 text-gray-900 px-8 py-3.5 rounded-full text-sm font-semibold hover:border-gray-500 hover:bg-gray-50 transition">
                Sign Up
              </Link>
            )}
            {visitor === "in" && (
              <Link href="/my-tickets" className="border border-gray-300 text-gray-900 px-8 py-3.5 rounded-full text-sm font-semibold hover:border-gray-500 hover:bg-gray-50 transition">
                <FiTag className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />My Tickets
              </Link>
            )}
          </div>
          <div className="flex flex-wrap gap-6 justify-center mt-12 text-xs text-gray-500 font-medium">
            <span className="flex items-center gap-1"><span className="text-red-600">✓</span> Free to browse</span>
            <span className="flex items-center gap-1"><span className="text-red-600">✓</span> Free event reservations</span>
            <span className="flex items-center gap-1"><span className="text-red-600">✓</span> New events daily</span>
          </div>
        </div>
      </section>

      {/* THINGS TO DO (replaces Browse by Category) */}
      {showcase.length > 0 && (
        <section className="px-4 sm:px-6 py-16 w-full border-b border-gray-200">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-end justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">Things to do, any day</h2>
                <p className="text-gray-500 text-sm">Go-karting, hikes, waterfalls, wildlife and more across Kenya</p>
              </div>
              <Link href="/experiences" className="text-sm font-medium text-red-600 hover:text-red-700 transition whitespace-nowrap">
                See all →
              </Link>
            </div>
            <ExperienceShowcase items={showcase} />
            {experiences.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 mt-6">
                {experiences.map((x) => <ExperienceCard key={x.id} exp={x} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {/* YOUR TOWN */}
      <section className="px-4 sm:px-6 pt-10 w-full">
        <div className="max-w-6xl mx-auto">
          <TownStrip />
        </div>
      </section>

      {/* IDEAS / COLLECTIONS */}
      <section className="px-4 sm:px-6 py-16 w-full border-b border-gray-200">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">Ideas for you</h2>
              <p className="text-gray-500 text-sm">Date nights, squad plans, outdoors and more</p>
            </div>
            <Link href="/collections" className="text-sm font-medium text-red-600 hover:text-red-700 transition whitespace-nowrap">See all →</Link>
          </div>
          <CollectionTiles />
        </div>
      </section>

      {/* CLUBS TEASER */}
      <section className="px-4 sm:px-6 py-12 w-full border-b border-gray-200">
        <Link href="/clubs" className="group block max-w-6xl mx-auto relative overflow-hidden rounded-[24px] bg-gradient-to-br from-orange-500 via-rose-600 to-fuchsia-700 p-7 md:p-10 text-[#fff] shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
          <FiUsers className="absolute -right-6 -bottom-8 w-48 h-48 md:w-64 md:h-64 opacity-15" aria-hidden="true" />
          <p className="relative text-xs font-bold uppercase tracking-[0.18em] text-[#fff]/80 mb-2">Clubs & communities</p>
          <h2 className="relative text-2xl md:text-4xl font-black tracking-tight max-w-xl leading-tight">Find your people — every week.</h2>
          <p className="relative text-[#fff]/90 max-w-lg mt-2 text-sm md:text-base">Running clubs, hiking groups, cycling rides, book clubs, tech meetups and open mics. Many are free.</p>
          <div className="relative flex flex-wrap gap-2 mt-5">
            {["Running", "Hiking", "Cycling", "Books", "Tech", "Poetry"].map((x) => (
              <span key={x} className="text-xs font-semibold bg-[#000]/20 rounded-full px-3 py-1.5">{x}</span>
            ))}
          </div>
          <span className="relative inline-block mt-6 bg-[#fff] text-[#111] font-bold text-sm px-5 py-2.5 rounded-full group-hover:scale-105 transition">Browse clubs →</span>
        </Link>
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

          <div className="text-center mt-12">
            <Link href="/events" className="border border-red-600/50 text-red-600 px-8 py-3 rounded-full text-sm font-semibold hover:bg-red-600 hover:text-white transition">
              View All Events
            </Link>
          </div>
        </div>
      </section>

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
              <FiCamera className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Seen a poster? Share it
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}