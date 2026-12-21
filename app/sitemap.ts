import { COLLECTIONS } from "@/lib/collections";
import type { MetadataRoute } from "next";
import { getSupabasePublic } from "@/lib/supabase-public";
import { CITIES } from "@/lib/cities";
import { activeTowns } from "@/lib/town-hub";
import { isEventUpcoming } from "@/lib/event-dates";
import { siteUrl } from "@/lib/ticket-code";

// /sitemap.xml — every public page plus each upcoming event, for Google.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();

  const fixed: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/this-weekend`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/events`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/experiences`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/promote`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/clubs`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/collections`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    ...COLLECTIONS.map((c) => ({ url: `${base}/collections/${c.slug}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.7 })),
    { url: `${base}/movies`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/sports`, lastModified: now, changeFrequency: "hourly", priority: 0.7 },
    { url: `${base}/planners`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/submit`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/tickets`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${base}/gallery`, lastModified: now, changeFrequency: "weekly", priority: 0.4 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.1 },
  ];

  const hubs: MetadataRoute.Sitemap = [
    { url: `${base}/towns`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    ...(await activeTowns().catch(() => [])).map((c) => ({ url: `${base}/${c.slug}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.9 })),
  ];
  const cities: MetadataRoute.Sitemap = CITIES.map((c) => ({
    url: `${base}/events/in/${c.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  let events: MetadataRoute.Sitemap = [];
  try {
    const { data } = await getSupabasePublic()
      .from("events")
      .select("id, date, end_date, created_at")
      .eq("status", "approved");
    events = (data || [])
      .filter((e: { date: string; end_date: string | null }) => isEventUpcoming(e))
      .map((e: { id: number; created_at: string | null }) => ({
        url: `${base}/events/${e.id}`,
        lastModified: e.created_at ? new Date(e.created_at) : now,
        changeFrequency: "daily" as const,
        priority: 0.8,
      }));
  } catch {
    // Database unreachable at build time — still serve the fixed pages.
  }

  let experiences: MetadataRoute.Sitemap = [];
  try {
    const { data } = await getSupabasePublic().from("experiences").select("slug, updated_at").eq("status", "approved");
    experiences = (data || []).map((e: { slug: string; updated_at: string | null }) => ({
      url: `${base}/experiences/${e.slug}`,
      lastModified: e.updated_at ? new Date(e.updated_at) : now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));
  } catch {}

  let clubs: MetadataRoute.Sitemap = [];
  try {
    const { data } = await getSupabasePublic().from("clubs").select("slug, updated_at").eq("status", "approved");
    clubs = (data || []).map((c: { slug: string; updated_at: string | null }) => ({
      url: `${base}/clubs/${c.slug}`,
      lastModified: c.updated_at ? new Date(c.updated_at) : now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));
  } catch {
    clubs = [];
  }

  return [...fixed, ...hubs, ...cities, ...events, ...experiences, ...clubs];
}
