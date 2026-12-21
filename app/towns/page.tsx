import type { Metadata } from "next";
import Link from "next/link";
import { FiMapPin } from "react-icons/fi";
import { townsOverview } from "@/lib/town-hub";

export const revalidate = 1800;

const n = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

const title = "Towns — what's on across Kenya";
const description = "Pick your town to see events this weekend, places to go and clubs to join in Nairobi, Mombasa, Kisumu, Nakuru, Eldoret and more.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/towns" },
  openGraph: { title, description, url: "/towns", images: ["/og-default.png"] },
};

export default async function TownsPage() {
  const towns = (await townsOverview()).sort(
    (a, b) => b.events + b.places + b.clubs - (a.events + a.places + a.clubs) || a.name.localeCompare(b.name),
  );
  return (
    <main className="min-h-screen bg-white px-4 sm:px-6 py-10">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight mb-1">Pick your town</h1>
        <p className="text-gray-500 text-sm mb-8">Events this weekend, places to go and clubs to join — town by town.</p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {towns.map((t) => (
            <Link key={t.slug} href={"/" + t.slug}
              className="group relative overflow-hidden rounded-[20px] min-h-[150px] p-4 flex flex-col justify-end text-[#fff] bg-gradient-to-br from-emerald-600 to-slate-800 shadow-[0_10px_24px_rgba(0,0,0,0.3)] hover:-translate-y-0.5 transition">
              {t.image && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  <span className="absolute inset-0 bg-gradient-to-t from-[#000]/85 via-[#000]/35 to-transparent" aria-hidden="true" />
                </>
              )}
              <span className="relative flex items-center gap-1.5 text-lg font-extrabold"><FiMapPin className="w-4 h-4" /> {t.name}</span>
              <span className="relative text-xs text-[#fff]/85 mt-1">
                {n(t.events, "event")}{t.weekend ? ` · ${t.weekend} this weekend` : ""} · {n(t.places, "place")} · {n(t.clubs, "club")}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
