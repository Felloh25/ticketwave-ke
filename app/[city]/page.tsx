import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FiArrowRight, FiCalendar, FiCamera, FiCompass, FiUsers } from "react-icons/fi";
import { CITIES, findCity } from "@/lib/cities";
import { activeTowns, townHub } from "@/lib/town-hub";
import { weekendRangeLabel } from "@/lib/weekend";
import { EventCard } from "@/components/EventCard";
import { ExperienceCard } from "@/components/ExperienceCard";
import { ClubCard } from "@/components/ClubCard";
import { MakeMyTown } from "@/components/TownPicker";

// One page per town with everything on: events this weekend and later,
// things to do any day and clubs. e.g. /nairobi, /kisumu
export const revalidate = 1800;
export const dynamicParams = false;

export function generateStaticParams() {
  return CITIES.map((c) => ({ city: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city: slug } = await params;
  const city = findCity(slug);
  if (!city) return { title: "Not found", robots: { index: false } };
  const title = `Things to do in ${city.name} this weekend — events, places & clubs`;
  const description = `What's on in ${city.name}, Kenya: events this weekend, concerts and parties, places to go any day, and clubs and communities to join. Updated every day.`;
  return {
    title,
    description,
    alternates: { canonical: `/${city.slug}` },
    openGraph: { title, description, url: `/${city.slug}`, images: ["/og-default.png"] },
  };
}

function SectionHead({ title, sub, href, link }: { title: string; sub?: string; href?: string; link?: string }) {
  return (
    <div className="flex items-end justify-between gap-3 mb-5">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
        {sub && <p className="text-gray-500 text-sm mt-0.5">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700 whitespace-nowrap">
          {link} <FiArrowRight />
        </Link>
      )}
    </div>
  );
}

export default async function TownPage({ params }: { params: Promise<{ city: string }> }) {
  const { city: slug } = await params;
  const [hub, active] = await Promise.all([townHub(slug), activeTowns()]);
  if (!hub) notFound();
  const { city, days, weekend, later, places, clubs, cover } = hub;
  const total = weekend.length + later.length;
  // Towns with nothing on yet are hidden until something is added there.
  if (total + places.length + clubs.length === 0) notFound();
  const others = active.filter((c) => c.slug !== city.slug);

  const jump = [
    { href: "#weekend", label: "This weekend", n: weekend.length, icon: FiCalendar },
    { href: "#places", label: "Things to do", n: places.length, icon: FiCompass },
    { href: "#clubs", label: "Clubs", n: clubs.length, icon: FiUsers },
  ];

  return (
    <main className="min-h-screen bg-white">
      {/* HERO */}
      <section className="relative overflow-hidden text-[#fff] bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900">
        {cover?.image_url && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover.image_url} alt="" title={cover.image_credit || undefined} className="absolute inset-0 w-full h-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-r from-[#000]/85 via-[#000]/55 to-[#000]/20" aria-hidden="true" />
          </>
        )}
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#fff]/80 mb-3">Your guide to {city.name}</p>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-[1.05] max-w-3xl">What&apos;s on in {city.name}</h1>
          <p className="text-[#fff]/85 text-base md:text-lg mt-4 max-w-xl">
            Events this weekend, places to go any day and clubs to join — all in one place, updated every day.
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-6">
            <MakeMyTown slug={city.slug} name={city.name} />
            {jump.map((j) => (
              <a key={j.href} href={j.href} className="inline-flex items-center gap-1.5 text-sm font-semibold bg-[#000]/30 hover:bg-[#000]/45 backdrop-blur px-4 py-2.5 rounded-full transition">
                <j.icon /> {j.label} <span className="text-[#fff]/70">· {j.n}</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-16">
        {/* THIS WEEKEND */}
        <section id="weekend" className="scroll-mt-24">
          <SectionHead title="This weekend" sub={`${weekendRangeLabel(days)} in ${city.name}`} href={`/events/in/${city.slug}`} link={total === 1 ? "See the 1 event" : `All ${total} events`} />
          {weekend.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {weekend.slice(0, 6).map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          ) : (
            <div className="border border-dashed border-gray-300 rounded-3xl p-8 text-center">
              <p className="text-gray-900 font-semibold mb-1">Nothing listed for this weekend in {city.name} yet</p>
              <p className="text-gray-500 text-sm mb-5">
                {places.length > 0 ? "Try one of the places below — they're open any day." : "New events are added every day."} Seen a poster around town?
              </p>
              <Link href="/submit" className="inline-flex items-center gap-1.5 bg-red-600 text-white px-5 py-2.5 rounded-full text-sm font-bold hover:bg-red-700 transition">
                <FiCamera /> Share a poster
              </Link>
            </div>
          )}
        </section>

        {/* COMING UP */}
        {later.length > 0 && (
          <section>
            <SectionHead title="Coming up" sub={`Later in ${city.name}`} href={`/events/in/${city.slug}`} link="See all" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {later.slice(0, 6).map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </section>
        )}

        {/* THINGS TO DO */}
        <section id="places" className="scroll-mt-24">
          <SectionHead title="Things to do any day" sub="Fun places, nature, wildlife and culture" href="/experiences" link="All things to do" />
          {places.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {places.slice(0, 8).map((x) => <ExperienceCard key={x.id} exp={x} />)}
            </div>
          ) : (
            <p className="text-gray-500 text-sm border border-dashed border-gray-300 rounded-3xl p-8 text-center">
              No places listed in {city.name} yet. Run a fun place here? <Link href="/contact" className="text-red-600 hover:underline">Get listed for free</Link>.
            </p>
          )}
        </section>

        {/* CLUBS */}
        <section id="clubs" className="scroll-mt-24">
          <SectionHead title="Clubs & communities" sub={`Meet people in ${city.name} every week`} href="/clubs" link="All clubs" />
          {clubs.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {clubs.slice(0, 6).map((c) => <ClubCard key={c.id} club={c} />)}
            </div>
          ) : (
            <div className="border border-dashed border-gray-300 rounded-3xl p-8 text-center">
              <p className="text-gray-900 font-semibold mb-1">No clubs listed in {city.name} yet</p>
              <p className="text-gray-500 text-sm mb-5">Running club, book club, hiking group? Add it so people here can find it.</p>
              <Link href="/clubs/suggest" className="inline-flex items-center gap-1.5 bg-red-600 text-white px-5 py-2.5 rounded-full text-sm font-bold hover:bg-red-700 transition">
                <FiUsers /> Add a club
              </Link>
            </div>
          )}
        </section>

        {/* OTHER TOWNS */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 mb-4">Other towns</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((c) => (
              <Link key={c.slug} href={"/" + c.slug} className="px-4 py-2 rounded-full text-sm border border-gray-200 text-gray-600 hover:text-gray-900 hover:border-gray-300 transition">
                {c.name}
              </Link>
            ))}
            <Link href="/towns" className="px-4 py-2 rounded-full text-sm font-semibold text-red-600 hover:underline">All towns →</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
