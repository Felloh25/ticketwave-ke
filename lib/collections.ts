import type { IconType } from "react-icons";
import { GiCampingTent, GiFamilyHouse, GiGraduateCap, GiHearts, GiMusicalNotes, GiPartyPopper } from "react-icons/gi";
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
  icon: IconType;
  blurb: string;
  gradient: string;
  event: (e: CollectionEvent) => boolean;
  place: (x: Experience) => boolean;
  /** Places whose photo should be the cover, best first. */
  coverPlaces?: string[];
  /** Event titles that make a good cover poster for this list. */
  coverWords?: RegExp;
};

const hour = (e: CollectionEvent) => parseEventDate(e.date)?.getHours() ?? -1;
const evening = (e: CollectionEvent) => hour(e) >= 17 || (hour(e) >= 0 && hour(e) < 4 && /\s-\s*\d/.test(e.date));
const text = (e: CollectionEvent) => `${e.title} ${e.description || ""} ${e.location}`.toLowerCase();
const goodFor = (x: Experience, who: string) => (x.good_for || []).includes(who);

export const COLLECTIONS: Collection[] = [
  {
    slug: "date-night",
    title: "Date night ideas",
    icon: GiHearts,
    blurb: "Live music, comedy, food spots, movie nights and places made for two.",
    gradient: "from-rose-500 to-fuchsia-700",
    event: (e) => ["Music", "Comedy", "Food", "Art", "Movies"].includes(e.tag || "") && (evening(e) || e.tag === "Food"),
    place: (x) => goodFor(x, "Dates"),
    coverPlaces: ["Giraffe Centre", "Kiambethu Tea Farm", "Crescent Island"],
  },
  {
    slug: "squad",
    title: "Out with the squad",
    icon: GiPartyPopper,
    blurb: "Parties, matches, road trips and activities that are better with the whole group.",
    gradient: "from-orange-500 to-rose-600",
    event: (e) => ["Music", "Sports", "Travel", "Comedy"].includes(e.tag || ""),
    place: (x) => goodFor(x, "Groups") || goodFor(x, "Friends"),
    coverPlaces: ["Ngong Hills", "Two Rivers Theme Park"],
    coverWords: /party|fest|festival|match|concert|trip/i,
  },
  {
    slug: "nightlife",
    title: "Nightlife & parties",
    icon: GiMusicalNotes,
    blurb: "Club nights, concerts and parties after dark across Kenya.",
    gradient: "from-violet-600 to-indigo-800",
    event: (e) => e.tag === "Music" && evening(e),
    place: () => false,
    coverWords: /party|dj\b|club|night|concert|live|fest|amapiano|reggae|rave|gig|countdown|new year/i,
  },
  {
    slug: "outdoors",
    title: "Outdoors & adventure",
    icon: GiCampingTent,
    blurb: "Hikes, waterfalls, road trips, rafting and fresh air.",
    gradient: "from-emerald-500 to-teal-700",
    event: (e) => e.tag === "Travel" || /hike|hiking|camp|trail|safari|run\b|marathon|cycling|tour/.test(text(e)),
    place: (x) => ["Adventure", "Nature", "Water & Beach"].includes(x.category),
    coverPlaces: ["Karura Forest", "Hell's Gate National Park", "Lake Nakuru National Park"],
    coverWords: /hike|camp|safari|trip|trail/i,
  },
  {
    slug: "family",
    title: "Family & kids",
    icon: GiFamilyHouse,
    blurb: "Kid-friendly events, parks, animals and fun days out for the whole family.",
    gradient: "from-sky-500 to-blue-700",
    event: (e) => e.tag === "Family" || /\bkids?\b|family|children/.test(text(e)),
    place: (x) => goodFor(x, "Kids"),
    coverPlaces: ["Sheldrick Elephant Orphanage", "Two Rivers Theme Park", "Lake Nakuru National Park", "Haller Park"],
    coverWords: /kids|family|children|fun day|christmas/i,
  },
  {
    slug: "campus-and-careers",
    title: "Campus & careers",
    icon: GiGraduateCap,
    blurb: "University events, tech meetups, workshops and networking for students and young professionals.",
    gradient: "from-amber-500 to-orange-700",
    event: (e) => ["Education", "Tech", "Networking"].includes(e.tag || "") || /university|campus|college|students?\b/.test(text(e)),
    place: () => false,
    coverWords: /tech|summit|meetup|conference|career|hackathon|workshop|expo/i,
  },
];

export const findCollection = (slug: string) => COLLECTIONS.find((c) => c.slug === slug);
