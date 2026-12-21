import { FiUsers } from "react-icons/fi";
import type { Metadata } from "next";
import Link from "next/link";
import { getSupabasePublic } from "@/lib/supabase-public";
import { CLUB_COLUMNS, type Club } from "@/lib/clubs";
import { ClubsBrowser } from "@/components/ClubsBrowser";

export const revalidate = 600;

const title = "Clubs & communities in Kenya — running, hiking, book clubs & more";
const description =
  "Find your people: running clubs, hiking groups, cycling rides, book clubs, tech communities and open mics in Nairobi and across Kenya — with when they meet and how to join.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/clubs" },
  openGraph: { title, description, url: "/clubs", images: ["/og-default.png"] },
};

export default async function ClubsPage() {
  let items: Club[] = [];
  try {
    const { data } = await getSupabasePublic()
      .from("clubs")
      .select(CLUB_COLUMNS)
      .eq("status", "approved")
      .order("featured", { ascending: false })
      .order("name");
    items = (data || []) as Club[];
  } catch {
    items = [];
  }
  const free = items.filter((c) => /^free\b/i.test(c.cost || "")).length;

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200">
        <div className="absolute inset-0 bg-gradient-to-br from-red-600/15 via-transparent to-fuchsia-600/10" aria-hidden="true" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600 mb-3">Clubs & communities</p>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight text-gray-900 max-w-2xl leading-tight">
            Find your people. <span className="text-red-600">Every week.</span>
          </h1>
          <p className="text-gray-600 max-w-xl mt-4">
            Running clubs, hiking groups, cycling rides, book clubs, tech meetups and open mics — when they meet, what it costs and how to join.
          </p>
          <div className="flex flex-wrap gap-6 mt-6 text-sm">
            <span className="text-gray-900"><b className="text-2xl font-black">{items.length}</b> <span className="text-gray-500">clubs</span></span>
            <span className="text-gray-900"><b className="text-2xl font-black">{free}</b> <span className="text-gray-500">free to join</span></span>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <ClubsBrowser items={items} />

        <div className="mt-14 text-center border border-gray-200 bg-gray-50 rounded-3xl p-8">
          <FiUsers className="w-9 h-9 mx-auto mb-2 text-gray-400" aria-hidden="true" />
          <p className="text-gray-900 font-semibold mb-1">Run a club or part of one?</p>
          <p className="text-gray-500 text-sm mb-4">Add it for free so new members can find you.</p>
          <Link href="/clubs/suggest" className="inline-block bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
            Add a club
          </Link>
        </div>
      </div>
    </div>
  );
}
