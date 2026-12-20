import type { Metadata } from "next";
import Link from "next/link";
import { getSupabasePublic } from "@/lib/supabase-public";
import { EXPERIENCE_COLUMNS, type Experience } from "@/lib/experiences";
import { ExperiencesBrowser } from "@/components/ExperiencesBrowser";

// Things to do any day — server-rendered so Google can read the list.
export const revalidate = 600;

const title = "Things to do in Kenya — go-karting, hikes, water parks & more";
const description =
  "Fun things to do any day in Kenya: go-karting, paintball, ziplining, hikes, waterfalls, water parks, wildlife and culture in Nairobi, Mombasa, Kisumu, Naivasha and more.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/experiences" },
  openGraph: { title, description, url: "/experiences", images: ["/og-default.png"] },
};

export default async function ExperiencesPage() {
  let items: Experience[] = [];
  try {
    const { data } = await getSupabasePublic()
      .from("experiences")
      .select(EXPERIENCE_COLUMNS)
      .eq("status", "approved")
      .order("featured", { ascending: false })
      .order("name");
    items = (data || []) as Experience[];
  } catch {
    items = [];
  }

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200 px-6 py-16 text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-6">
            Experiences
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-3">Things to do, any day</h1>
          <p className="text-gray-600 max-w-xl mx-auto">
            No event this weekend? Go-karting, paintball, ziplining, hikes, waterfalls, water parks and more — all over Kenya.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <ExperiencesBrowser items={items} />

        <div className="mt-14 text-center border border-gray-200 bg-gray-50 rounded-3xl p-8">
          <p className="text-gray-900 font-semibold mb-1">Run an activity or a fun place?</p>
          <p className="text-gray-500 text-sm mb-4">Get listed on TicketWave for free.</p>
          <Link href="/contact" className="inline-block bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
            List your place
          </Link>
        </div>
      </div>
    </div>
  );
}
