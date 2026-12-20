import type { Metadata } from "next";
import Link from "next/link";
import { getSupabasePublic } from "@/lib/supabase-public";
import { EXPERIENCE_COLUMNS, type Experience } from "@/lib/experiences";
import { ExperiencesBrowser } from "@/components/ExperiencesBrowser";
import { ExperienceShowcase } from "@/components/ExperienceShowcase";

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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight">Things to do, any day</h1>
        <p className="text-gray-500 text-sm mb-6">
          No event this weekend? Go-karting, paintball, ziplining, hikes, waterfalls, water parks and more — all over Kenya.
        </p>
        <ExperienceShowcase items={items.filter((e) => e.featured && e.image_url).concat(items.filter((e) => !e.featured && e.image_url)).slice(0, 6)} />
      </div>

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
