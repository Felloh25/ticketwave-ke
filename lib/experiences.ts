// Experiences: things to do any day (go-karting, hikes, water parks...).
// Stored in the "experiences" table; see supabase/2026-12-20-experiences-and-end-dates.sql.

export type Experience = {
  id: number;
  slug: string;
  name: string;
  category: string;
  activities: string[] | null;
  town: string;
  area: string | null;
  description: string | null;
  price_from: number | null;
  image_url: string | null;
  image_credit?: string | null;
  image_source?: string | null;
  website: string | null;
  phone: string | null;
  open_hours: string | null;
  good_for: string[] | null;
  featured: boolean;
  status?: string;
};

export const EXPERIENCE_COLUMNS =
  "id, slug, name, category, activities, town, area, description, price_from, image_url, image_credit, image_source, website, phone, open_hours, good_for, featured";

export const EXPERIENCE_CATEGORIES: { name: string; emoji: string; gradient: string }[] = [
  { name: "Adventure", emoji: "🧗", gradient: "from-orange-500 to-rose-600" },
  { name: "Fun Parks", emoji: "🎢", gradient: "from-fuchsia-500 to-purple-600" },
  { name: "Nature", emoji: "🌲", gradient: "from-emerald-500 to-teal-700" },
  { name: "Wildlife", emoji: "🦒", gradient: "from-amber-500 to-orange-700" },
  { name: "Water & Beach", emoji: "🌊", gradient: "from-sky-500 to-blue-700" },
  { name: "Culture", emoji: "🏛️", gradient: "from-indigo-500 to-violet-700" },
  { name: "Farm & Food", emoji: "🍃", gradient: "from-lime-500 to-emerald-700" },
];

export const GOOD_FOR = ["Friends", "Dates", "Kids", "Groups", "Solo"];

export function categoryStyle(category: string) {
  return EXPERIENCE_CATEGORIES.find((c) => c.name === category) || { name: category, emoji: "✨", gradient: "from-slate-500 to-slate-700" };
}

// A picture for the card when there's no photo yet, from the main activity.
const ACTIVITY_EMOJI: [RegExp, string][] = [
  [/kart/i, "🏎️"], [/paintball|laser|archery/i, "🎯"], [/zip/i, "🪂"], [/raft|kayak/i, "🚣"],
  [/canopy|climb|abseil/i, "🧗"], [/water slide|swimming/i, "🏊"], [/ice skat|roller/i, "⛸️"],
  [/rides|theme|amusement/i, "🎢"], [/illusion/i, "🌀"], [/snorkel|dive|marine/i, "🤿"],
  [/boat|dhow/i, "🚤"], [/giraffe/i, "🦒"], [/elephant/i, "🐘"], [/rhino|game drive/i, "🦏"],
  [/croc|reptile|snake/i, "🐊"], [/colobus|monkey|chimp|primate/i, "🐒"], [/impala|walking safari/i, "🦌"],
  [/bird/i, "🦩"], [/hik|crater/i, "⛰️"], [/waterfall/i, "💦"], [/cycl|bike/i, "🚴"], [/forest|nature walk/i, "🌳"],
  [/picnic/i, "🧺"], [/tea/i, "🍵"], [/glass|art/i, "🎨"], [/dance/i, "💃"], [/museum|history|ruins/i, "🏛️"],
  [/viewpoint|view|running/i, "🌄"], [/rock/i, "🪨"],
];

export function experienceEmoji(e: Pick<Experience, "activities" | "category" | "name">): string {
  // The first-listed activity decides ("Cycling, Gorge hike, Rock climbing" → 🚴)
  for (const text of [...(e.activities || []), e.name]) {
    for (const [re, emoji] of ACTIVITY_EMOJI) if (re.test(text)) return emoji;
  }
  return categoryStyle(e.category).emoji;
}

export function priceFromLabel(price: number | null | undefined): string {
  if (price === null || price === undefined) return "Check price";
  if (price === 0) return "Free";
  return "From KSh " + price.toLocaleString("en-KE");
}

export function mapsUrl(e: Pick<Experience, "name" | "area" | "town">): string {
  const q = [e.name, e.area, e.town, "Kenya"].filter(Boolean).join(", ");
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

/** Does an event's location mention this town (or a nearby part of it)? */
export function sameTown(location: string | null | undefined, town: string): boolean {
  const loc = (location || "").toLowerCase();
  const t = town.toLowerCase().trim();
  return !!t && loc.includes(t);
}
