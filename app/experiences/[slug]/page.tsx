import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getSupabasePublic } from "@/lib/supabase-public";
import { EXPERIENCE_COLUMNS, categoryStyle, mapsUrl, priceFromLabel, sameTown, type Experience } from "@/lib/experiences";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { eventDateRange, priceLabel } from "@/lib/event-display";
import { siteUrl } from "@/lib/ticket-code";
import { EventImg } from "@/components/EventImg";
import { ExperienceArt, ExperienceCard } from "@/components/ExperienceCard";

export const revalidate = 600;

const getExperience = cache(async (slug: string): Promise<Experience | null> => {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { data } = await getSupabasePublic()
    .from("experiences")
    .select(EXPERIENCE_COLUMNS)
    .eq("slug", slug)
    .eq("status", "approved")
    .maybeSingle();
  return (data as Experience) || null;
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const exp = await getExperience(slug);
  if (!exp) return { title: "Not found", robots: { index: false } };
  const title = `${exp.name}, ${exp.town} — ${(exp.activities || []).slice(0, 3).join(", ") || exp.category}`;
  const description = (exp.description || `${exp.name} in ${exp.town}, Kenya.`).slice(0, 160);
  const images = exp.image_url ? [{ url: exp.image_url, alt: exp.name }] : [{ url: "/og-default.png", width: 1200, height: 630, alt: "TicketWave KE" }];
  return {
    title,
    description,
    alternates: { canonical: `/experiences/${exp.slug}` },
    openGraph: { title, description, url: `/experiences/${exp.slug}`, images },
  };
}

type EventRow = { id: number; title: string; date: string; end_date: string | null; location: string; price: number; tag: string | null; image_url: string | null; source: string | null; ticket_url: string | null };

export default async function ExperiencePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const exp = await getExperience(slug);
  if (!exp) notFound();

  const db = getSupabasePublic();
  const [evRes, moreRes] = await Promise.all([
    db.from("events").select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url").eq("status", "approved").ilike("location", `%${exp.town}%`),
    db.from("experiences").select(EXPERIENCE_COLUMNS).eq("status", "approved").eq("town", exp.town).neq("id", exp.id).limit(4),
  ]);
  const events = sortByEventDate(((evRes.data || []) as EventRow[]).filter((e) => sameTown(e.location, exp.town) && isEventUpcoming(e))).slice(0, 3);
  const more = (moreRes.data || []) as Experience[];
  const style = categoryStyle(exp.category);
  const website = exp.website && /^https?:\/\//i.test(exp.website) ? exp.website : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: exp.name,
    description: exp.description || undefined,
    url: `${siteUrl()}/experiences/${exp.slug}`,
    image: exp.image_url || undefined,
    address: { "@type": "PostalAddress", streetAddress: exp.area || undefined, addressLocality: exp.town, addressCountry: "KE" },
    touristType: exp.good_for || undefined,
  };

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="px-6 pt-6 max-w-4xl mx-auto">
        <Link href="/experiences" className="text-gray-500 text-sm hover:text-gray-900 transition">← All things to do</Link>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-6">
        <div className="relative h-64 md:h-80 rounded-3xl overflow-hidden mb-6">
          <ExperienceArt exp={exp} big />
          <span className="absolute top-4 left-4 text-xs font-bold bg-black/60 text-[#fff] px-3 py-1.5 rounded-full">
            {style.emoji} {exp.category}
          </span>
          <span className="absolute top-4 right-4 text-sm font-bold bg-black/60 text-[#fff] px-4 py-2 rounded-full">
            {priceFromLabel(exp.price_from)}
          </span>
        </div>

        {exp.image_url && exp.image_credit && (
          <p className="text-[11px] text-gray-400 -mt-4 mb-5 text-right">
            {exp.image_source && /^https:\/\//.test(exp.image_source) ? (
              <a href={exp.image_source} target="_blank" rel="noopener noreferrer" className="hover:text-gray-600">{exp.image_credit}</a>
            ) : (
              exp.image_credit
            )}
          </p>
        )}

        <h1 className="text-2xl md:text-4xl font-bold text-gray-900 mb-3 leading-snug">{exp.name}</h1>
        <div className="flex flex-wrap gap-3 mb-6">
          <span className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-full px-4 py-2">📍 {[exp.area, exp.town].filter(Boolean).join(", ")}</span>
          {exp.open_hours && <span className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-full px-4 py-2">🕐 {exp.open_hours}</span>}
          {(exp.good_for || []).length > 0 && (
            <span className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-full px-4 py-2">👥 Good for {(exp.good_for || []).join(", ").toLowerCase()}</span>
          )}
        </div>

        {(exp.activities || []).length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {(exp.activities || []).map((a) => (
              <span key={a} className="text-sm text-gray-900 border border-red-600/30 bg-red-600/10 rounded-full px-3 py-1">{a}</span>
            ))}
          </div>
        )}

        {exp.description && (
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 mb-6">
            <h2 className="text-gray-900 font-bold text-sm mb-3 uppercase tracking-wider">About</h2>
            <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-line">{exp.description}</p>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-3 mb-4">
          <a href={mapsUrl(exp)} target="_blank" rel="noopener noreferrer"
            className="flex-1 text-center bg-red-600 text-white py-4 rounded-full font-bold text-sm hover:bg-red-700 transition">
            📍 Directions
          </a>
          {website && (
            <a href={website} target="_blank" rel="noopener noreferrer"
              className="flex-1 text-center border border-gray-200 text-gray-900 py-4 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
              Website / book ↗
            </a>
          )}
          {exp.phone && (
            <a href={"tel:" + exp.phone.replace(/[^\d+]/g, "")}
              className="flex-1 text-center border border-gray-200 text-gray-900 py-4 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
              📞 {exp.phone}
            </a>
          )}
        </div>
        <p className="text-xs text-gray-400 mb-10">
          Prices and opening hours can change — check with the place before you go.
        </p>

        {events.length > 0 && (
          <div className="mb-10">
            <h2 className="text-gray-900 font-bold text-lg mb-4">Events in {exp.town}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {events.map((e) => (
                <Link key={e.id} href={"/events/" + e.id} className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden hover:border-red-600/40 transition group">
                  <div className="relative h-32 overflow-hidden">
                    <EventImg src={e.image_url} tag={e.tag} alt={e.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                    <span className="absolute top-2 right-2 text-xs font-bold bg-black/70 text-[#fff] px-2 py-0.5 rounded-full">{priceLabel(e)}</span>
                  </div>
                  <div className="p-3">
                    <h3 className="text-gray-900 text-sm font-semibold mb-1 line-clamp-1">{e.title}</h3>
                    <p className="text-xs text-gray-500">{eventDateRange(e.date, e.end_date)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {more.length > 0 && (
          <div>
            <h2 className="text-gray-900 font-bold text-lg mb-4">More to do in {exp.town}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {more.map((m) => <ExperienceCard key={m.id} exp={m} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
