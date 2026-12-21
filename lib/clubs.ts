// Clubs & communities: running clubs, hiking groups, book clubs, tech
// communities... Stored in the "clubs" table; see supabase/2026-12-21-clubs.sql.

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
  status?: string;
  submitted_by?: string | null;
};

export const CLUB_COLUMNS =
  "id, slug, name, category, town, area, blurb, description, meets, cost, how_to_join, website, instagram, tags, featured";

export const CLUB_CATEGORIES: { name: string; emoji: string; gradient: string; words: RegExp }[] = [
  { name: "Running", emoji: "🏃", gradient: "from-orange-500 to-rose-600", words: /run|marathon|jog/i },
  { name: "Hiking", emoji: "🥾", gradient: "from-emerald-500 to-teal-700", words: /hike|hiking|trek|climb|trail/i },
  { name: "Cycling", emoji: "🚴", gradient: "from-sky-500 to-blue-700", words: /cycl|bike|ride/i },
  { name: "Book club", emoji: "📚", gradient: "from-amber-500 to-orange-700", words: /book|reading|readers/i },
  { name: "Tech", emoji: "💻", gradient: "from-indigo-500 to-violet-700", words: /tech|dev|code|coding|hackathon|ai\b/i },
  { name: "Poetry & arts", emoji: "🎤", gradient: "from-fuchsia-500 to-purple-700", words: /poetry|poet|open mic|spoken word|art/i },
  { name: "Sports", emoji: "⚽", gradient: "from-lime-500 to-emerald-700", words: /football|basketball|frisbee|volleyball|tennis|padel|swim/i },
  { name: "Social", emoji: "🤝", gradient: "from-rose-500 to-fuchsia-700", words: /social|meetup|community|games/i },
  { name: "Faith & giving", emoji: "🙏", gradient: "from-teal-500 to-cyan-700", words: /volunteer|charity|church|fellowship/i },
];

export function clubStyle(category: string) {
  return CLUB_CATEGORIES.find((c) => c.name === category) || { name: category, emoji: "👥", gradient: "from-gray-500 to-gray-700", words: /$^/ };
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
