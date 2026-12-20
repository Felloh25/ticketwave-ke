import type { MetadataRoute } from "next";
import { getSupabasePublic } from "@/lib/supabase-public";
import { CITIES } from "@/lib/cities";
import { isUpcoming } from "@/lib/event-dates";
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
      .select("id, date, created_at")
      .eq("status", "approved");
    events = (data || [])
      .filter((e: { date: string }) => isUpcoming(e.date))
      .map((e: { id: number; created_at: string | null }) => ({
        url: `${base}/events/${e.id}`,
        lastModified: e.created_at ? new Date(e.created_at) : now,
        changeFrequency: "daily" as const,
        priority: 0.8,
      }));
  } catch {
    // Database unreachable at build time — still serve the fixed pages.
  }

  return [...fixed, ...cities, ...events];
}
