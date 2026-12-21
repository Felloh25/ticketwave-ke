// Ready-made collections ("Date night ideas", "Out with the squad"...), built
// automatically from upcoming events and Things to do.
import type { Experience } from "@/lib/experiences";
import { parseEventDate } from "@/lib/event-dates";

export type CollectionEvent = {
  id: number;
  title: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string | null;
  image_url?: string | null;
  source?: string | null;
  ticket_url?: string | null;
  description?: string | null;
};

export type Collection = {
  slug: string;
  title: string;
  emoji: string;
  blurb: string;
  gradient: string;
  event: (e: CollectionEvent) => boolean;
  place: (x: Experience) => boolean;
};

const hour = (e: CollectionEvent) => parseEventDate(e.date)?.getHours() ?? -1;
const evening = (e: CollectionEvent) => hour(e) >= 17 || (hour(e) >= 0 && hour(e) < 4 && /\s-\s*\d/.test(e.date));
const text = (e: CollectionEvent) => `${e.title} ${e.description || ""} ${e.location}`.toLowerCase();
const goodFor = (x: Experience, who: string) => (x.good_for || []).includes(who);

export const COLLECTIONS: Collection[] = [
  {
    slug: "date-night",
    title: "Date night ideas",
    emoji: "💘",
    blurb: "Live music, comedy, food spots, movie nights and places made for two.",
    gradient: "from-rose-500 to-fuchsia-700",
    event: (e) => ["Music", "Comedy", "Food", "Art", "Movies"].includes(e.tag || "") && (evening(e) || e.tag === "Food"),
    place: (x) => goodFor(x, "Dates"),
  },
  {
    slug: "squad",
    title: "Out with the squad",
    emoji: "🎉",
    blurb: "Parties, matches, road trips and activities that are better with the whole group.",
    gradient: "from-orange-500 to-rose-600",
    event: (e) => ["Music", "Sports", "Travel", "Comedy"].includes(e.tag || ""),
    place: (x) => goodFor(x, "Groups") || goodFor(x, "Friends"),
  },
  {
    slug: "nightlife",
    title: "Nightlife & parties",
    emoji: "🪩",
    blurb: "Club nights, concerts and parties after dark across Kenya.",
    gradient: "from-violet-600 to-indigo-800",
    event: (e) => e.tag === "Music" && evening(e),
    place: () => false,
  },
  {
    slug: "outdoors",
    title: "Outdoors & adventure",
    emoji: "🏕️",
    blurb: "Hikes, waterfalls, road trips, rafting and fresh air.",
    gradient: "from-emerald-500 to-teal-700",
    event: (e) => e.tag === "Travel" || /hike|hiking|camp|trail|safari|run\b|marathon|cycling|tour/.test(text(e)),
    place: (x) => ["Adventure", "Nature", "Water & Beach"].includes(x.category),
  },
  {
    slug: "family",
    title: "Family & kids",
    emoji: "👨‍👩‍👧",
    blurb: "Kid-friendly events, parks, animals and fun days out for the whole family.",
    gradient: "from-sky-500 to-blue-700",
    event: (e) => e.tag === "Family" || /\bkids?\b|family|children/.test(text(e)),
    place: (x) => goodFor(x, "Kids"),
  },
  {
    slug: "campus-and-careers",
    title: "Campus & careers",
    emoji: "🎓",
    blurb: "University events, tech meetups, workshops and networking for students and young professionals.",
    gradient: "from-amber-500 to-orange-700",
    event: (e) => ["Education", "Tech", "Networking"].includes(e.tag || "") || /university|campus|college|students?\b/.test(text(e)),
    place: () => false,
  },
];

export const findCollection = (slug: string) => COLLECTIONS.find((c) => c.slug === slug);
