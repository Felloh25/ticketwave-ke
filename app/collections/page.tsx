import type { Metadata } from "next";
import { COLLECTIONS } from "@/lib/collections";
import { collectionItems } from "@/lib/collections-data";
import { CollectionTiles } from "@/components/CollectionTiles";

export const revalidate = 600;

const title = "Ideas: date nights, squad plans, outdoors & more in Kenya";
const description = "Ready-made lists of things to do in Kenya: date night ideas, plans for the squad, nightlife, outdoors, family days out and campus events.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/collections" },
  openGraph: { title, description, url: "/collections", images: ["/og-default.png"] },
};

export default async function CollectionsPage() {
  const counts = await Promise.all(COLLECTIONS.map(async (c) => {
    const { events, places } = await collectionItems(c, 500);
    return events.length + places.length;
  }));
  return (
    <main className="min-h-screen bg-white px-4 sm:px-6 py-10">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight mb-1">Ideas for you</h1>
        <p className="text-gray-500 text-sm mb-8">Not sure what to do? Start with a list. They update every day.</p>
        <CollectionTiles counts={counts} />
      </div>
    </main>
  );
}
