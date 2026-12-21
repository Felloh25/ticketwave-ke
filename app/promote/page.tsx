import type { Metadata } from "next";
import { FiCheck, FiEye, FiMapPin, FiStar } from "react-icons/fi";
import { getSupabasePublic } from "@/lib/supabase-public";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { PROMO_PLANS } from "@/lib/featured";
import { PromoteForm } from "@/components/PromoteForm";

export const revalidate = 600;

const title = "Promote your event — get featured on TicketWave KE";
const description = "Put your event at the top of TicketWave KE: pinned on the homepage, Events and your town's page, with a Featured badge. From KSh 500 a week.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/promote" },
  openGraph: { title, description, url: "/promote", images: ["/og-default.png"] },
};

export default async function PromotePage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const { event } = await searchParams;
  const { data } = await getSupabasePublic().from("events").select("id, title, date, end_date").eq("status", "approved");
  const options = sortByEventDate(((data || []) as { id: number; title: string; date: string; end_date: string | null }[]).filter((e) => isEventUpcoming(e)))
    .map((e) => ({ id: e.id, title: e.title, date: e.date }));

  const why = [
    { icon: FiStar, title: "Top of the homepage", text: "The first events every visitor sees." },
    { icon: FiMapPin, title: "First in your town", text: "Pinned on Events and on your town's page." },
    { icon: FiEye, title: "Stands out", text: "A yellow Featured badge on your event card." },
  ];

  return (
    <main className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200">
        <div className="absolute inset-0 bg-gradient-to-br from-[#facc15]/15 via-transparent to-red-600/10" aria-hidden="true" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600 mb-3">For organisers</p>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight text-gray-900 max-w-2xl leading-tight">Get your event to the top.</h1>
          <p className="text-gray-600 max-w-xl mt-4">Feature your event on TicketWave KE so more people in your town find it and buy tickets.</p>
          <div className="grid sm:grid-cols-3 gap-4 mt-8">
            {why.map((w) => (
              <div key={w.title} className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
                <w.icon className="w-6 h-6 text-red-600 mb-3" aria-hidden="true" />
                <p className="text-gray-900 font-bold">{w.title}</p>
                <p className="text-gray-500 text-sm">{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-[1fr_1.2fr] gap-10">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-5">Plans</h2>
          <div className="space-y-4">
            {PROMO_PLANS.map((p) => (
              <div key={p.id} className="border border-gray-200 bg-gray-50 rounded-2xl p-5">
                <div className="flex items-baseline justify-between gap-3 mb-3">
                  <p className="text-gray-900 font-bold text-lg">{p.name}</p>
                  <p className="text-red-600 font-black text-xl whitespace-nowrap">KSh {p.price.toLocaleString("en-KE")}<span className="text-xs text-gray-500 font-medium"> / {p.days} days</span></p>
                </div>
                <ul className="space-y-1.5">
                  {p.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2 text-sm text-gray-600"><FiCheck className="text-red-600 mt-0.5 shrink-0" aria-hidden="true" /> {perk}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-4">Pay by M-Pesa after we confirm. Listing your event is still free — featuring is optional.</p>
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-5">Request a featured spot</h2>
          <PromoteForm events={options} initialEvent={Number(event) || undefined} />
        </div>
      </div>
    </main>
  );
}
