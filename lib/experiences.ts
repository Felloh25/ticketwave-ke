// Experiences: things to do any day (go-karting, hikes, water parks...).
// Stored in the "experiences" table; see supabase/2026-12-20-experiences-and-end-dates.sql.
import type { IconType } from "react-icons";
import { FiCompass } from "react-icons/fi";
import {
  GiCanoe, GiCarousel, GiCrocJaws, GiCycling, GiDeer, GiElephant, GiF1Car, GiFlamingo, GiForest, GiGreekTemple,
  GiIceSkate, GiMonkey, GiMountainClimbing, GiMountains, GiPaintBrush, GiParachute, GiPineTree, GiSnorkel,
  GiSpeedBoat, GiStonePile, GiSunrise, GiSwimfins, GiTargetArrows, GiTeapot, GiWaterfall, GiWaterSplash,
} from "react-icons/gi";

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

export const EXPERIENCE_CATEGORIES: { name: string; icon: IconType; gradient: string }[] = [
  { name: "Adventure", icon: GiMountainClimbing, gradient: "from-orange-500 to-rose-600" },
  { name: "Fun Parks", icon: GiCarousel, gradient: "from-fuchsia-500 to-purple-600" },
  { name: "Nature", icon: GiPineTree, gradient: "from-emerald-500 to-teal-700" },
  { name: "Wildlife", icon: GiElephant, gradient: "from-amber-500 to-orange-700" },
  { name: "Water & Beach", icon: GiWaterSplash, gradient: "from-sky-500 to-blue-700" },
  { name: "Culture", icon: GiGreekTemple, gradient: "from-indigo-500 to-violet-700" },
  { name: "Farm & Food", icon: GiTeapot, gradient: "from-lime-500 to-emerald-700" },
];

export const GOOD_FOR = ["Friends", "Dates", "Kids", "Groups", "Solo"];

export function categoryStyle(category: string) {
  return EXPERIENCE_CATEGORIES.find((c) => c.name === category) || { name: category, icon: FiCompass as IconType, gradient: "from-slate-500 to-slate-700" };
}

// A picture for the card when there's no photo yet, from the main activity.
const ACTIVITY_ICON: [RegExp, IconType][] = [
  [/kart/i, GiF1Car], [/paintball|laser|archery/i, GiTargetArrows], [/zip/i, GiParachute], [/raft|kayak/i, GiCanoe],
  [/canopy|climb|abseil/i, GiMountainClimbing], [/water slide|swimming/i, GiSwimfins], [/ice skat|roller/i, GiIceSkate],
  [/rides|theme|amusement/i, GiCarousel], [/snorkel|dive|marine/i, GiSnorkel],
  [/boat|dhow/i, GiSpeedBoat], [/elephant|giraffe|rhino|game drive|safari/i, GiElephant],
  [/croc|reptile|snake/i, GiCrocJaws], [/colobus|monkey|chimp|primate/i, GiMonkey], [/impala/i, GiDeer],
  [/bird/i, GiFlamingo], [/hik|crater/i, GiMountains], [/waterfall/i, GiWaterfall], [/cycl|bike/i, GiCycling], [/forest|nature walk/i, GiForest],
  [/tea/i, GiTeapot], [/glass|art/i, GiPaintBrush], [/museum|history|ruins/i, GiGreekTemple],
  [/viewpoint|view|running/i, GiSunrise], [/rock/i, GiStonePile],
];

export function experienceIcon(e: Pick<Experience, "activities" | "category" | "name">): IconType {
  // The first-listed activity decides ("Cycling, Gorge hike, Rock climbing" -> cycling)
  for (const text of [...(e.activities || []), e.name]) {
    for (const [re, icon] of ACTIVITY_ICON) if (re.test(text)) return icon;
  }
  return categoryStyle(e.category).icon;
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
