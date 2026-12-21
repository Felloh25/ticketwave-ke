// Clubs & communities: running clubs, hiking groups, book clubs, tech
// communities... Stored in the "clubs" table; see supabase/2026-12-21-clubs.sql.
import type { IconType } from "react-icons";
import { FiUsers } from "react-icons/fi";
import { GiBookshelf, GiCycling, GiHiking, GiLaptop, GiMicrophone, GiPrayer, GiRunningShoe, GiSoccerBall, GiThreeFriends } from "react-icons/gi";

export type Club = {
  id: number;
  slug: string;
  name: string;
  category: string;
  town: string;
  area: string | null;
  blurb: string | null;
  description: string | null;
  meets: string | null;
  cost: string | null;
  how_to_join: string | null;
  website: string | null;
  instagram: string | null;
  tags: string[] | null;
  featured: boolean;
  image_url?: string | null;
  image_credit?: string | null;
  image_source?: string | null;
  status?: string;
  submitted_by?: string | null;
};

export const CLUB_COLUMNS =
  "id, slug, name, category, town, area, blurb, description, meets, cost, how_to_join, website, instagram, tags, featured, image_url, image_credit, image_source";

/** Short price for cards: "Free", "From KSh 600" or "Ask the club". */
export function priceShort(cost: string | null | undefined): { label: string; free: boolean; known: boolean } {
  const c = (cost || "").trim();
  if (/^free\b/i.test(c)) return { label: "Free", free: true, known: true };
  const m = c.replace(/,/g, "").match(/KSh\s*(\d+)/i);
  if (m) return { label: `From KSh ${Number(m[1]).toLocaleString("en-KE")}`, free: false, known: true };
  return { label: "Ask the club", free: false, known: false };
}

export const CLUB_CATEGORIES: { name: string; icon: IconType; gradient: string; words: RegExp }[] = [
  { name: "Running", icon: GiRunningShoe, gradient: "from-orange-500 to-rose-600", words: /run|marathon|jog/i },
  { name: "Hiking", icon: GiHiking, gradient: "from-emerald-500 to-teal-700", words: /hike|hiking|trek|climb|trail/i },
  { name: "Cycling", icon: GiCycling, gradient: "from-sky-500 to-blue-700", words: /cycl|bike|ride/i },
  { name: "Book club", icon: GiBookshelf, gradient: "from-amber-500 to-orange-700", words: /book|reading|readers/i },
  { name: "Tech", icon: GiLaptop, gradient: "from-indigo-500 to-violet-700", words: /tech|dev|code|coding|hackathon|ai\b/i },
  { name: "Poetry & arts", icon: GiMicrophone, gradient: "from-fuchsia-500 to-purple-700", words: /poetry|poet|open mic|spoken word|art/i },
  { name: "Sports", icon: GiSoccerBall, gradient: "from-lime-500 to-emerald-700", words: /football|basketball|frisbee|volleyball|tennis|padel|swim/i },
  { name: "Social", icon: GiThreeFriends, gradient: "from-rose-500 to-fuchsia-700", words: /social|meetup|community|games/i },
  { name: "Faith & giving", icon: GiPrayer, gradient: "from-teal-500 to-cyan-700", words: /volunteer|charity|church|fellowship/i },
];

export function clubStyle(category: string) {
  return CLUB_CATEGORIES.find((c) => c.name === category) || { name: category, icon: FiUsers as IconType, gradient: "from-gray-500 to-gray-700", words: /$^/ };
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

/** Where to send people to find/join the club: its site, Instagram, or a web search. */
export function clubLinks(c: Pick<Club, "name" | "town" | "website" | "instagram">) {
  const website = c.website && /^https:\/\//i.test(c.website) ? c.website : null;
  const ig = c.instagram ? c.instagram.replace(/^@/, "").replace(/[^A-Za-z0-9._]/g, "") : "";
  return {
    website,
    instagram: ig ? `https://www.instagram.com/${ig}/` : null,
    search: `https://www.google.com/search?q=${encodeURIComponent(`${c.name} ${c.town} Kenya`)}`,
  };
}
