"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { cleanEventDate, eventImage, onEventImageError, priceLabel } from "@/lib/event-display";
import { isUpcoming, sortByEventDate } from "@/lib/event-dates";
import { WhatsAppButton } from "@/components/EventSocial";

type Match = {
  id: string;
  competition: string;
  competition_code: string;
  competition_emblem: string | null;
  home_team: string;
  away_team: string;
  home_crest: string | null;
  away_crest: string | null;
  kickoff_at: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
  updated_at?: string;
};

type SportsEvent = {
  id: number;
  title: string;
  date: string;
  location: string;
  price: number;
  tag: string;
  image_url: string;
  source: string | null;
  ticket_url: string | null;
};

const COMPETITIONS = [
  { code: "ALL", label: "All" },
  { code: "PL", label: "Premier League" },
  { code: "CL", label: "Champions League" },
  { code: "PD", label: "La Liga" },
  { code: "SA", label: "Serie A" },
  { code: "BL1", label: "Bundesliga" },
  { code: "FL1", label: "Ligue 1" },
];

const TABS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "results", label: "Results" },
  { id: "kenya", label: "Sports in Kenya" },
] as const;

const TZ = "Africa/Nairobi";
const LIVE = new Set(["IN_PLAY", "PAUSED", "LIVE"]);

function dayLabel(iso: string) {
  const d = new Date(iso);
  const key = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: TZ });
  const today = new Date();
  const tomorrow = new Date(Date.now() + 86400000);
  const yesterday = new Date(Date.now() - 86400000);
  if (key(d) === key(today)) return "Today";
  if (key(d) === key(tomorrow)) return "Tomorrow";
  if (key(d) === key(yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-KE", { timeZone: TZ, weekday: "long", day: "numeric", month: "short" });
}

function kickoffTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-KE", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true });
}

function Crest({ src, alt }: { src: string | null; alt: string }) {
  if (!src) return <span className="w-7 h-7 rounded-full bg-gray-100 flex-shrink-0" />;
  return <img src={src} alt={alt} loading="lazy" className="w-7 h-7 object-contain flex-shrink-0" />;
}

function MatchRow({ m, now }: { m: Match; now: number }) {
  const finished = m.status === "FINISHED";
  const off = m.status === "POSTPONED" || m.status === "CANCELLED" || m.status === "SUSPENDED";
  // Scores refresh every few hours, so a match that kicked off long ago but
  // isn't marked finished yet is waiting for its result, not still live.
  const startedLongAgo = now - new Date(m.kickoff_at).getTime() > 150 * 60 * 1000;
  const awaiting = !finished && !off && startedLongAgo;
  const live = LIVE.has(m.status) && !awaiting;
  return (
    <div className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3">
      <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
        <span className="text-sm text-gray-900 font-medium truncate text-right">{m.home_team}</span>
        <Crest src={m.home_crest} alt={m.home_team} />
      </div>
      <div className="w-20 text-center flex-shrink-0">
        {finished || live ? (
          <span className={"text-lg font-bold " + (live ? "text-red-600" : "text-gray-900")}>
            {m.home_score ?? 0} – {m.away_score ?? 0}
          </span>
        ) : awaiting ? (
          <span className="text-xs font-semibold text-gray-500">Result soon</span>
        ) : off ? (
          <span className="text-xs font-semibold text-gray-500">{m.status.charAt(0) + m.status.slice(1).toLowerCase()}</span>
        ) : (
          <span className="text-sm font-semibold text-red-600">{kickoffTime(m.kickoff_at)}</span>
        )}
        {live && <span className="block text-[10px] font-bold text-red-600 tracking-wider">LIVE</span>}
        {finished && <span className="block text-[10px] text-gray-500 tracking-wider">FT</span>}
      </div>
      <div className="flex-1 flex items-center gap-2 min-w-0">
        <Crest src={m.away_crest} alt={m.away_team} />
        <span className="text-sm text-gray-900 font-medium truncate">{m.away_team}</span>
      </div>
    </div>
  );
}

export default function SportsPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [events, setEvents] = useState<SportsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("upcoming");
  const [comp, setComp] = useState("ALL");
  const [loadedAt, setLoadedAt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [mRes, eRes] = await Promise.all([
        supabase
          .from("sports_matches")
          .select("id, competition, competition_code, competition_emblem, home_team, away_team, home_crest, away_crest, kickoff_at, status, home_score, away_score, updated_at")
          .order("kickoff_at", { ascending: true }),
        supabase
          .from("events")
          .select("id, title, date, location, price, tag, image_url, source, ticket_url")
          .eq("status", "approved")
          .eq("tag", "Sports"),
      ]);
      if (cancelled) return;
      setLoadedAt(Date.now());
      setMatches(mRes.data || []);
      setEvents(sortByEventDate((eRes.data || []).filter((e) => isUpcoming(e.date))));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // While a match is being played: every minute, ask the server to refresh
  // scores (it only really fetches once every 5 minutes), then re-read them.
  const liveNow = matches.some((m) => {
    const k = new Date(m.kickoff_at).getTime();
    return m.status !== "FINISHED" && k <= loadedAt + 10 * 60 * 1000 && loadedAt - k < 150 * 60 * 1000;
  });
  useEffect(() => {
    if (!liveNow) return;
    let stopped = false;
    const tick = async () => {
      try {
        await fetch("/api/sports/live", { method: "POST" });
      } catch {}
      const { data } = await supabase
        .from("sports_matches")
        .select("id, competition, competition_code, competition_emblem, home_team, away_team, home_crest, away_crest, kickoff_at, status, home_score, away_score, updated_at")
        .order("kickoff_at", { ascending: true });
      if (stopped || !data) return;
      setMatches(data);
      setLoadedAt(Date.now());
    };
    tick();
    const timer = setInterval(tick, 60 * 1000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [liveNow]);

  const lastUpdate = matches.reduce((t, m) => Math.max(t, m.updated_at ? new Date(m.updated_at).getTime() : 0), 0);

  const { upcoming, results } = useMemo(() => {
    const inComp = matches.filter((m) => comp === "ALL" || m.competition_code === comp);
    return {
      upcoming: inComp.filter((m) => m.status !== "FINISHED"),
      results: inComp.filter((m) => m.status === "FINISHED").reverse(),
    };
  }, [matches, comp]);

  const list = tab === "upcoming" ? upcoming : results;
  const groups = useMemo(() => {
    const out: { day: string; byComp: { comp: string; emblem: string | null; items: Match[] }[] }[] = [];
    for (const m of list) {
      const day = dayLabel(m.kickoff_at);
      let g = out.find((x) => x.day === day);
      if (!g) out.push((g = { day, byComp: [] }));
      let c = g.byComp.find((x) => x.comp === m.competition);
      if (!c) g.byComp.push((c = { comp: m.competition, emblem: m.competition_emblem, items: [] }));
      c.items.push(m);
    }
    return out;
  }, [list]);

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200 px-6 py-16 text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-6">
            Sports
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-3">Fixtures &amp; results</h1>
          <p className="text-gray-600 max-w-xl mx-auto">
            Big football matches coming up, last week&apos;s scores, and sports events happening around Kenya. Times are Kenyan time.
          </p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="flex flex-wrap gap-2 mb-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={"px-5 py-2 rounded-full text-sm font-medium transition border " +
                (tab === t.id ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600 hover:text-gray-900")}>
              {t.label}
            </button>
          ))}
        </div>

        {tab !== "kenya" && (
          <div className="flex flex-wrap gap-2 mb-8">
            {COMPETITIONS.map((c) => (
              <button
                key={c.code}
                onClick={() => setComp(c.code)}
                className={"px-3 py-1.5 rounded-full text-xs font-medium transition border " +
                  (comp === c.code ? "bg-gray-900 text-white border-gray-900" : "border-gray-200 text-gray-600 hover:text-gray-900")}>
                {c.label}
              </button>
            ))}
          </div>
        )}

        {!loading && tab !== "kenya" && liveNow && (
          <p className="flex items-center gap-2 text-xs text-gray-600 mb-6">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            Live — scores update automatically
            {lastUpdate > 0 && (
              <span className="text-gray-500">
                · last update {new Date(lastUpdate).toLocaleTimeString("en-KE", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true })}
              </span>
            )}
          </p>
        )}

        {loading && (
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto my-24" />
        )}

        {!loading && tab !== "kenya" && groups.length === 0 && (
          <div className="text-center py-20 border border-dashed border-gray-300 rounded-3xl">
            <p className="text-4xl mb-3">⚽</p>
            <p className="text-gray-900 font-semibold mb-1">
              {matches.length === 0 ? "Fixtures are on their way" : tab === "upcoming" ? "No upcoming matches here" : "No recent results here"}
            </p>
            <p className="text-gray-500 text-sm">
              {matches.length === 0 ? "Matches update every few hours. Check back soon." : "Try another competition."}
            </p>
          </div>
        )}

        {!loading && tab !== "kenya" && groups.length > 0 && (
          <div className="flex flex-col gap-8">
            {groups.map((g) => (
              <div key={g.day}>
                <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 mb-3">{g.day}</h2>
                <div className="flex flex-col gap-5">
                  {g.byComp.map((c) => (
                    <div key={c.comp}>
                      <div className="flex items-center gap-2 mb-2">
                        {c.emblem && <img src={c.emblem} alt="" className="w-5 h-5 object-contain" />}
                        <span className="text-xs font-semibold text-gray-600">{c.comp}</span>
                      </div>
                      <div className="flex flex-col gap-2">
                        {c.items.map((m) => <MatchRow key={m.id} m={m} now={loadedAt} />)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && tab === "kenya" && events.length === 0 && (
          <div className="text-center py-20 border border-dashed border-gray-300 rounded-3xl">
            <p className="text-4xl mb-3">🏃</p>
            <p className="text-gray-900 font-semibold mb-1">No sports events listed yet</p>
            <p className="text-gray-500 text-sm mb-6">Organising a match, tournament, run or marathon? List it for free.</p>
            <Link href="/planners" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
              List a sports event
            </Link>
          </div>
        )}

        {!loading && tab === "kenya" && events.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {events.map((e) => (
              <Link
                key={e.id}
                href={"/events/" + e.id}
                className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden hover:border-red-600/40 transition group block">
                <div className="relative h-40 overflow-hidden">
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
                  <p className="text-xs text-gray-500 mb-1">📅 {cleanEventDate(e.date)}</p>
                  <p className="text-xs text-gray-500 mb-3">📍 {e.location}</p>
                  <WhatsAppButton event={e} />
                </div>
              </Link>
            ))}
          </div>
        )}

        <p className="text-gray-500 text-xs mt-12 text-center">
          Football data provided by the{" "}
          <a href="https://www.football-data.org/" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-900">
            Football-Data.org API
          </a>
          . During matches, scores refresh about every 5 minutes; on the free data plan they can run a few minutes behind.
        </p>
      </div>
    </div>
  );
}
