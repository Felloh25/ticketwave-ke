import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COLLECTIONS, findCollection } from "@/lib/collections";
import { collectionItems, collectionCovers } from "@/lib/collections-data";
import { EventCard } from "@/components/EventCard";
import { ExperienceCard } from "@/components/ExperienceCard";

export const revalidate = 600;

export function generateStaticParams() {
  return COLLECTIONS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = findCollection(slug);
  if (!c) return { title: "Not found", robots: { index: false } };
  const title = `${c.title} in Kenya`;
  return {
    title,
    description: c.blurb,
    alternates: { canonical: `/collections/${c.slug}` },
    openGraph: { title, description: c.blurb, url: `/collections/${c.slug}`, images: ["/og-default.png"] },
  };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = findCollection(slug);
  if (!c) notFound();
  const [{ events, places }, covers] = await Promise.all([collectionItems(c), collectionCovers()]);
  const cover = covers.find((x) => x.slug === c.slug);
  const others = COLLECTIONS.filter((x) => x.slug !== c.slug);

  return (
    <main className="min-h-screen bg-white">
      <section className={"relative overflow-hidden bg-gradient-to-br text-[#fff] px-4 sm:px-6 py-16 md:py-20 " + c.gradient}>
        {cover?.image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover.image} alt="" title={cover.credit || undefined} className="absolute inset-0 w-full h-full object-cover" />
            <span className={"absolute inset-0 bg-gradient-to-br opacity-50 mix-blend-multiply " + c.gradient} aria-hidden="true" />
            <span className="absolute inset-0 bg-gradient-to-r from-[#000]/80 via-[#000]/50 to-[#000]/10" aria-hidden="true" />
          </>
        ) : (
          <c.icon className="absolute -right-4 -top-4 w-56 h-56 opacity-20" aria-hidden="true" />
        )}
        <div className="relative max-w-6xl mx-auto">
          <Link href="/collections" className="text-sm text-[#fff]/80 hover:text-[#fff]">All ideas</Link>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mt-3 mb-2">{c.title}</h1>
          <p className="text-[#fff]/85 max-w-xl">{c.blurb}</p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        {events.length > 0 && (
          <section className="mb-12">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Upcoming events <span className="text-gray-500 text-base font-medium">· {events.length}</span></h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </section>
        )}
        {places.length > 0 && (
          <section className="mb-12">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Places to go any day <span className="text-gray-500 text-base font-medium">· {places.length}</span></h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {places.map((x) => <ExperienceCard key={x.id} exp={x} />)}
            </div>
          </section>
        )}
        {events.length === 0 && places.length === 0 && (
          <div className="text-center py-16 border border-dashed border-gray-300 rounded-3xl mb-12">
            <c.icon className="w-10 h-10 mx-auto mb-3 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 font-semibold">Nothing here right now — check back soon.</p>
          </div>
        )}

        <h2 className="text-lg font-bold text-gray-900 mb-4">More ideas</h2>
        <div className="flex flex-wrap gap-2">
          {others.map((o) => (
            <Link key={o.slug} href={"/collections/" + o.slug} className="text-sm border border-gray-200 rounded-full px-4 py-2 text-gray-700 hover:border-red-600/40">
              <o.icon className="inline -mt-0.5 mr-1.5 w-4 h-4" aria-hidden="true" />{o.title}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
