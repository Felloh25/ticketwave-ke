"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FiCheck, FiMapPin } from "react-icons/fi";
import { CITIES } from "@/lib/cities";

const KEY = "tw_town";

type Town = { slug: string; name: string };
let townsCache: Promise<Town[]> | null = null;

/** Towns that have something on (empty ones hidden); [] until loaded. */
export function useActiveTowns(): Town[] {
  const [towns, setTowns] = useState<Town[]>([]);
  useEffect(() => {
    let alive = true;
    townsCache ??= fetch("/api/towns").then((r) => (r.ok ? r.json() : [])).catch(() => []);
    townsCache.then((t) => { if (alive && Array.isArray(t)) setTowns(t); });
    return () => { alive = false; };
  }, []);
  return towns;
}

export function savedTown(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function saveTown(slug: string) {
  try { localStorage.setItem(KEY, slug); } catch {}
}

/** "Make this my town" button on a town hub. */
export function MakeMyTown({ slug, name }: { slug: string; name: string }) {
  const [mine, setMine] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMine(savedTown() === slug), 0);
    return () => clearTimeout(id);
  }, [slug]);
  return (
    <button
      type="button"
      onClick={() => { saveTown(slug); setMine(true); }}
      className={"inline-flex items-center gap-1.5 text-sm font-bold px-5 py-2.5 rounded-full transition " +
        (mine ? "bg-[#fff]/15 text-[#fff] border border-[#fff]/30" : "bg-[#fff] text-[#111] hover:scale-105")}>
      {mine ? <><FiCheck /> {name} is your town</> : <><FiMapPin /> Make {name} my town</>}
    </button>
  );
}

/** Homepage strip: your town's hub, or a row of towns to pick from. */
export function TownStrip() {
  const [town, setTown] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const towns = useActiveTowns();
  useEffect(() => {
    const id = setTimeout(() => { setTown(savedTown()); setReady(true); }, 0);
    return () => clearTimeout(id);
  }, []);
  const city = towns.find((c) => c.slug === town) || (towns.length === 0 ? CITIES.find((c) => c.slug === town) : undefined);
  if (!ready || towns.length === 0) return <div className="h-[92px]" aria-hidden="true" />;

  if (city) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50 border border-gray-200 rounded-[20px] p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-red-600 mb-1">Your town</p>
          <p className="text-gray-900 font-bold text-lg">Everything happening in {city.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setTown(null)} className="text-sm text-gray-500 hover:text-gray-900 px-3 py-2">Change</button>
          <Link href={"/" + city.slug} className="bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-full hover:bg-red-700 transition whitespace-nowrap">
            Open {city.name} →
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-[20px] p-5">
      <p className="text-gray-900 font-bold mb-3 flex items-center gap-2"><FiMapPin className="text-red-600" /> Where are you? See everything in your town</p>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {towns.map((c) => (
          <Link key={c.slug} href={"/" + c.slug} onClick={() => saveTown(c.slug)}
            className="px-4 py-2 rounded-full text-sm font-semibold border border-gray-200 bg-white text-gray-700 hover:border-red-600/50 hover:text-gray-900 transition whitespace-nowrap">
            {c.name}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Footer links to the towns that have something on. */
export function TownLinks({ className = "" }: { className?: string }) {
  const towns = useActiveTowns();
  return (
    <>
      {towns.map((c) => (
        <Link key={c.slug} href={"/" + c.slug} className={className}>{c.name}</Link>
      ))}
    </>
  );
}
