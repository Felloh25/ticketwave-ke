"use client";
import { FiCompass } from "react-icons/fi";
import { useState } from "react";
import { ExperienceCard } from "@/components/ExperienceCard";
import { EXPERIENCE_CATEGORIES, GOOD_FOR, type Experience } from "@/lib/experiences";

export function ExperiencesBrowser({ items }: { items: Experience[] }) {
  const [category, setCategory] = useState("All");
  const [town, setTown] = useState("All");
  const [who, setWho] = useState("Anyone");
  const [q, setQ] = useState("");

  // Towns with the most places first
  const count: Record<string, number> = {};
  for (const e of items) count[e.town] = (count[e.town] || 0) + 1;
  const towns = Object.keys(count)
    .sort((a, b) => count[b] - count[a] || a.localeCompare(b))
    .map((t) => ({ t, n: count[t] }));

  const categories = EXPERIENCE_CATEGORIES.filter((c) => items.some((e) => e.category === c.name));

  const needle = q.trim().toLowerCase();
  const shown = items.filter((e) => {
      if (category !== "All" && e.category !== category) return false;
      if (town !== "All" && e.town !== town) return false;
      if (who !== "Anyone" && !(e.good_for || []).includes(who)) return false;
      if (needle) {
        const hay = [e.name, e.town, e.area, e.category, ...(e.activities || [])].join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
  });

  const chip = (active: boolean) =>
    "px-4 py-2 rounded-full text-sm font-medium border transition whitespace-nowrap " +
    (active ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600 hover:border-red-600/40 hover:text-gray-900");
  const select = "bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-red-600";

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-6 px-6 md:mx-0 md:px-0 md:flex-wrap">
        <button className={chip(category === "All")} onClick={() => setCategory("All")}>All</button>
        {categories.map((c) => (
          <button key={c.name} className={chip(category === c.name)} onClick={() => setCategory(c.name)}>
            <c.icon className="inline -mt-0.5 mr-1.5 w-4 h-4" aria-hidden="true" />{c.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search: go-karting, hiking, waterfall…"
          className={select + " placeholder-gray-400"}
        />
        <select value={town} onChange={(e) => setTown(e.target.value)} className={select} aria-label="Town">
          <option value="All">All towns ({items.length})</option>
          {towns.map(({ t, n }) => (
            <option key={t} value={t}>{t} ({n})</option>
          ))}
        </select>
        <select value={who} onChange={(e) => setWho(e.target.value)} className={select} aria-label="Good for">
          <option value="Anyone">Good for anyone</option>
          {GOOD_FOR.map((g) => (
            <option key={g} value={g}>Good for {g.toLowerCase()}</option>
          ))}
        </select>
      </div>

      <p className="text-sm text-gray-500 mb-4">
        {shown.length} {shown.length === 1 ? "thing" : "things"} to do{town !== "All" ? " in " + town : " across Kenya"}
      </p>

      {shown.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-gray-300 rounded-3xl">
          <FiCompass className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
          <p className="text-gray-900 font-semibold mb-1">Nothing matches yet</p>
          <p className="text-gray-500 text-sm">Try another town or activity.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {shown.map((e) => <ExperienceCard key={e.id} exp={e} />)}
        </div>
      )}
    </div>
  );
}
