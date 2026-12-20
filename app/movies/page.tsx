"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { cleanEventDate, eventDateRange, eventImage, onEventImageError, priceLabel } from "@/lib/event-display";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { WhatsAppButton } from "@/components/EventSocial";

type Movie = {
  tmdb_id: number;
  title: string;
  overview: string | null;
  poster_url: string | null;
  release_date: string | null;
  genres: string[] | null;
  rating: number | null;
  trailer_url: string | null;
  status: "now_showing" | "coming_soon";
};

type MovieNight = {
  id: number;
  title: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string;
  image_url: string;
  source: string | null;
  ticket_url: string | null;
};

const TABS = [
  { id: "now_showing", label: "Now showing" },
  { id: "coming_soon", label: "Coming soon" },
  { id: "nights", label: "Movie nights" },
] as const;

function releaseText(d: string | null, status: Movie["status"]) {
  if (!d) return status === "coming_soon" ? "Coming soon" : "In cinemas";
  const date = new Date(d + "T00:00:00");
  const nice = date.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
  // "Now showing" can include films opening in the next few days.
  const notOutYet = date.getTime() > Date.parse(new Date().toDateString());
  return status === "coming_soon" || notOutYet ? "In cinemas from " + nice : "Released " + nice;
}

function MovieCard({ m }: { m: Movie }) {
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden flex flex-col group">
      <div className="relative aspect-[2/3] overflow-hidden bg-gray-100">
        {m.poster_url && (
          <img
            src={m.poster_url}
            alt={m.title + " poster"}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
          />
        )}
        {m.rating ? (
          <span className="absolute top-2 right-2 text-xs font-bold bg-black/70 text-[#fff] px-2 py-1 rounded-full">
            ★ {m.rating.toFixed(1)}
          </span>
        ) : null}
      </div>
      <div className="p-3 flex flex-col flex-1">
        <h3 className="text-gray-900 font-semibold text-sm leading-snug line-clamp-2 mb-1">{m.title}</h3>
        <p className="text-red-600 text-xs font-medium mb-1">{releaseText(m.release_date, m.status)}</p>
        {m.genres && m.genres.length > 0 && (
          <p className="text-gray-500 text-xs mb-2 line-clamp-1">{m.genres.slice(0, 3).join(" · ")}</p>
        )}
        {m.overview && <p className="text-gray-600 text-xs leading-relaxed line-clamp-3 mb-3">{m.overview}</p>}
        {m.trailer_url && (
          <a
            href={m.trailer_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto text-center text-xs font-bold bg-red-600 text-white px-3 py-2 rounded-full hover:bg-red-700 transition">
            ▶ Watch trailer
          </a>
        )}
      </div>
    </div>
  );
}

export default function MoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [nights, setNights] = useState<MovieNight[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("now_showing");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [moviesRes, nightsRes] = await Promise.all([
        supabase
          .from("movies")
          .select("tmdb_id, title, overview, poster_url, release_date, genres, rating, trailer_url, status")
          .order("release_date", { ascending: true }),
        supabase
          .from("events")
          .select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url")
          .eq("status", "approved")
          .eq("tag", "Movies"),
      ]);
      if (cancelled) return;
      setMovies(moviesRes.data || []);
      setNights(sortByEventDate((nightsRes.data || []).filter((e) => isEventUpcoming(e))));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const nowShowing = movies
    .filter((m) => m.status === "now_showing")
    .sort((a, b) => (b.release_date || "").localeCompare(a.release_date || ""));
  const comingSoon = movies.filter((m) => m.status === "coming_soon");
  const counts = { now_showing: nowShowing.length, coming_soon: comingSoon.length, nights: nights.length };
  const shownMovies = tab === "now_showing" ? nowShowing : comingSoon;

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200 px-6 py-16 text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-6">
            Movies
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-3">What&apos;s on the big screen</h1>
          <p className="text-gray-600 max-w-xl mx-auto">
            Films in cinemas now, what&apos;s coming soon, and movie nights happening around Kenya.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex flex-wrap gap-2 mb-8">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={"px-5 py-2 rounded-full text-sm font-medium transition border " +
                (tab === t.id ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600 hover:text-gray-900")}>
              {t.label}
              {!loading && <span className="ml-2 opacity-70">{counts[t.id]}</span>}
            </button>
          ))}
        </div>

        {loading && (
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto my-24" />
        )}

        {!loading && tab !== "nights" && shownMovies.length === 0 && (
          <div className="text-center py-20 border border-dashed border-gray-300 rounded-3xl">
            <p className="text-4xl mb-3">🎬</p>
            <p className="text-gray-900 font-semibold mb-1">Movies are on their way</p>
            <p className="text-gray-500 text-sm">The movie list updates every morning. Check back soon.</p>
          </div>
        )}

        {!loading && tab !== "nights" && shownMovies.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {shownMovies.map((m) => <MovieCard key={m.tmdb_id} m={m} />)}
          </div>
        )}

        {!loading && tab === "nights" && nights.length === 0 && (
          <div className="text-center py-20 border border-dashed border-gray-300 rounded-3xl">
            <p className="text-4xl mb-3">🍿</p>
            <p className="text-gray-900 font-semibold mb-1">No movie nights listed yet</p>
            <p className="text-gray-500 text-sm mb-6">Hosting an outdoor screening or movie night? List it for free.</p>
            <Link href="/planners" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
              List a movie night
            </Link>
          </div>
        )}

        {!loading && tab === "nights" && nights.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {nights.map((e) => (
              <Link
                key={e.id}
                href={"/events/" + e.id}
                className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden hover:border-red-600/40 transition group block">
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={eventImage(e.image_url, e.tag)}
                    onError={onEventImageError(e.tag)}
                    alt={e.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <span className="absolute top-3 right-3 text-xs font-bold bg-black/70 text-[#fff] px-3 py-1 rounded-full">
                    {priceLabel(e)}
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-red-600 transition">{e.title}</h3>
                  <p className="text-xs text-gray-500 mb-1">📅 {eventDateRange(e.date, e.end_date)}</p>
                  <p className="text-xs text-gray-500 mb-3">📍 {e.location}</p>
                  <WhatsAppButton event={e} />
                </div>
              </Link>
            ))}
          </div>
        )}

        <p className="text-gray-500 text-xs mt-12 text-center">
          Movie information and posters from{" "}
          <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-900">
            TMDB
          </a>
          . This product uses the TMDB API but is not endorsed or certified by TMDB. Release dates are international and may
          differ slightly in Kenyan cinemas.
        </p>
      </div>
    </div>
  );
}
