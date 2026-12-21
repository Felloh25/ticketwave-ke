"use client";
import { useState } from "react";
import { FiSearch } from "react-icons/fi";
import { ClubCard } from "@/components/ClubCard";
import { CLUB_CATEGORIES, type Club } from "@/lib/clubs";

export function ClubsBrowser({ items }: { items: Club[] }) {
  const [category, setCategory] = useState("All");
  const [town, setTown] = useState("All");
  const [freeOnly, setFreeOnly] = useState(false);
  const [q, setQ] = useState("");

  const count: Record<string, number> = {};
  for (const c of items) count[c.town] = (count[c.town] || 0) + 1;
  const towns = Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b));
  const categories = CLUB_CATEGORIES.filter((c) => items.some((x) => x.category === c.name));

  const needle = q.trim().toLowerCase();
  const shown = items.filter((c) => {
    if (category !== "All" && c.category !== category) return false;
    if (town !== "All" && c.town !== town) return false;
    if (freeOnly && !/^free\b/i.test(c.cost || "")) return false;
    if (needle) {
      const hay = [c.name, c.town, c.area, c.category, c.blurb, ...(c.tags || [])].join(" ").toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });

  const chip = (active: boolean) =>
    "px-4 py-2 rounded-full text-sm font-medium border transition whitespace-nowrap " +
    (active ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600 hover:border-red-600/40 hover:text-gray-900");
  const field = "bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-red-600";

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 md:flex-wrap">
        <button className={chip(category === "All")} onClick={() => setCategory("All")}>All</button>
        {categories.map((c) => (
          <button key={c.name} className={chip(category === c.name)} onClick={() => setCategory(c.name)}>
            <c.icon className="inline -mt-0.5 mr-1.5 w-4 h-4" aria-hidden="true" />{c.name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: running, books, women, free…" className={field + " placeholder-gray-400"} />
        <select value={town} onChange={(e) => setTown(e.target.value)} className={field} aria-label="Town">
          <option value="All">All towns ({items.length})</option>
          {towns.map((t) => <option key={t} value={t}>{t} ({count[t]})</option>)}
        </select>
        <label className={field + " flex items-center gap-2 cursor-pointer select-none"}>
          <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} className="accent-red-600 w-4 h-4" />
          Free to join only
        </label>
      </div>

      {shown.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {shown.map((c) => <ClubCard key={c.id} club={c} />)}
        </div>
      ) : (
        <div className="text-center py-16 border border-dashed border-gray-300 rounded-3xl">
          <FiSearch className="w-9 h-9 mx-auto mb-3 text-gray-400" aria-hidden="true" />
          <p className="text-gray-900 font-semibold">No clubs match that yet.</p>
          <p className="text-gray-500 text-sm mt-1">Know one? Add it below so others can find it.</p>
        </div>
      )}
    </div>
  );
}
