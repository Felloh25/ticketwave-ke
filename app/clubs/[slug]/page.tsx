import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FaWhatsapp, FaInstagram } from "react-icons/fa";
import { getSupabasePublic } from "@/lib/supabase-public";
import { CLUB_COLUMNS, clubLinks, clubStyle, type Club } from "@/lib/clubs";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { siteUrl } from "@/lib/ticket-code";
import { ClubCard } from "@/components/ClubCard";
import { EventCard } from "@/components/EventCard";

export const revalidate = 600;

const getClub = cache(async (slug: string): Promise<Club | null> => {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { data } = await getSupabasePublic()
    .from("clubs")
    .select(CLUB_COLUMNS)
    .eq("slug", slug)
    .eq("status", "approved")
    .maybeSingle();
  return (data as Club) || null;
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const club = await getClub(slug);
  if (!club) return { title: "Not found", robots: { index: false } };
  const title = `${club.name} — ${club.category.toLowerCase()} club in ${club.town}`;
  const description = (club.blurb || club.description || `${club.name}, ${club.town}. When they meet and how to join.`).slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical: `/clubs/${club.slug}` },
    openGraph: { title, description, url: `/clubs/${club.slug}`, images: ["/og-default.png"] },
  };
}

type EventRow = { id: number; title: string; date: string; end_date: string | null; location: string; price: number; tag: string | null; image_url: string | null; source: string | null; ticket_url: string | null };

export default async function ClubPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const club = await getClub(slug);
  if (!club) notFound();

  const db = getSupabasePublic();
  // Their own upcoming events (matched by name) and similar clubs.
  const shortName = club.name.replace(/[^\p{L}\p{N} &'-]/gu, "").trim();
  const [evRes, moreRes] = await Promise.all([
    shortName.length >= 4
      ? db.from("events").select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url").eq("status", "approved").ilike("title", `%${shortName}%`)
      : Promise.resolve({ data: [] as EventRow[] }),
    db.from("clubs").select(CLUB_COLUMNS).eq("status", "approved").eq("category", club.category).neq("id", club.id).limit(12),
  ]);
  const events = sortByEventDate(((evRes.data || []) as EventRow[]).filter((e) => isEventUpcoming(e))).slice(0, 6);
  const more = ((moreRes.data || []) as Club[])
    .sort((a, b) => Number(b.town === club.town) - Number(a.town === club.town) || Number(b.featured) - Number(a.featured))
    .slice(0, 3);

  const style = clubStyle(club.category);
  const links = clubLinks(club);
  const pageUrl = `${siteUrl()}/clubs/${club.slug}`;
  const share = `https://wa.me/?text=${encodeURIComponent(`Let's join ${club.name}! ${club.blurb || ""}\n${pageUrl}`)}`;
  const facts = [
    { icon: "🗓️", label: "When", value: club.meets },
    { icon: "💸", label: "Cost", value: club.cost },
    { icon: "📍", label: "Where", value: club.area && club.area !== club.town ? `${club.area}, ${club.town}` : club.town },
  ].filter((f) => f.value);

  return (
    <main className="min-h-screen bg-white">
      <section className={"relative overflow-hidden bg-gradient-to-br text-[#fff] " + style.gradient}>
        <span className="absolute -right-6 -bottom-16 text-[260px] opacity-20 select-none leading-none" aria-hidden="true">{style.emoji}</span>
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16">
          <Link href="/clubs" className="text-sm text-[#fff]/80 hover:text-[#fff]">← All clubs</Link>
          <div className="flex flex-wrap items-center gap-2 mt-4 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider bg-[#000]/25 rounded-full px-3 py-1">{style.emoji} {club.category}</span>
            {club.featured && <span className="text-xs font-bold bg-[#000]/25 rounded-full px-3 py-1">⭐ Popular</span>}
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-tight max-w-3xl">{club.name}</h1>
          {club.blurb && <p className="text-[#fff]/90 text-lg mt-3 max-w-2xl">{club.blurb}</p>}
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-10">
          {facts.map((f) => (
            <div key={f.label} className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">{f.icon} {f.label}</p>
              <p className="text-gray-900 font-semibold">{f.value}</p>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-[1fr_340px] gap-8 mb-12">
          <div>
            {club.description && (
              <>
                <h2 className="text-xl font-bold text-gray-900 mb-3">About</h2>
                <p className="text-gray-600 leading-relaxed whitespace-pre-line">{club.description}</p>
              </>
            )}
            {(club.tags || []).length > 0 && (
              <div className="flex flex-wrap gap-2 mt-5">
                {(club.tags || []).map((t) => (
                  <span key={t} className="text-xs font-semibold text-gray-700 bg-gray-100 border border-gray-200 rounded-full px-3 py-1">{t}</span>
                ))}
              </div>
            )}
          </div>

          <aside className="bg-gray-50 border border-gray-200 rounded-3xl p-6 h-fit">
            <h2 className="text-lg font-bold text-gray-900 mb-2">How to join</h2>
            <p className="text-gray-600 text-sm leading-relaxed mb-5">{club.how_to_join || "Get in touch with the club to find out about the next meet-up."}</p>
            <div className="flex flex-col gap-2.5">
              {links.website && (
                <a href={links.website} target="_blank" rel="noopener noreferrer" className="text-center bg-red-600 text-white py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
                  Visit their page ↗
                </a>
              )}
              {links.instagram && (
                <a href={links.instagram} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 border border-gray-300 text-gray-900 py-3 rounded-full text-sm font-semibold hover:bg-gray-100 transition">
                  <FaInstagram /> Instagram
                </a>
              )}
              {!links.website && !links.instagram && (
                <a href={links.search} target="_blank" rel="noopener noreferrer" className="text-center bg-red-600 text-white py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
                  Find them online ↗
                </a>
              )}
              <a href={share} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 bg-green-600 text-white py-3 rounded-full text-sm font-semibold hover:bg-green-700 transition">
                <FaWhatsapp /> Invite a friend to join with you
              </a>
            </div>
            <p className="text-[11px] text-gray-400 mt-4 leading-relaxed">Times and fees can change — check with the club before you go.</p>
          </aside>
        </div>

        {events.length > 0 && (
          <section className="mb-12">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Their upcoming events</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </section>
        )}

        {more.length > 0 && (
          <section className="mb-12">
            <h2 className="text-xl font-bold text-gray-900 mb-4">More {club.category.toLowerCase()} {club.category === "Tech" || club.category === "Poetry & arts" ? "communities" : "clubs"}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {more.map((c) => <ClubCard key={c.id} club={c} />)}
            </div>
          </section>
        )}

        <div className="text-center text-sm text-gray-500">
          Is something here wrong, or is this your club? <Link href="/contact" className="text-red-600 hover:underline">Tell us</Link> and we&apos;ll update it.
        </div>
      </div>
    </main>
  );
}
