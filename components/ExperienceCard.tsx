"use client";
import { useState } from "react";
import Link from "next/link";
import { categoryStyle, experienceEmoji, priceFromLabel, type Experience } from "@/lib/experiences";

/** Photo if there is one (and it loads), otherwise a coloured card with the category's emoji. */
export function ExperienceArt({ exp, className = "", big = false }: { exp: Pick<Experience, "image_url" | "category" | "name"> & { activities?: string[] | null; image_credit?: string | null }; className?: string; big?: boolean }) {
  const [broken, setBroken] = useState(false);
  const style = categoryStyle(exp.category);
  if (exp.image_url && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={exp.image_url} alt={exp.name} title={exp.image_credit || undefined} onError={() => setBroken(true)} className={"w-full h-full object-cover " + className} />
    );
  }
  return (
    <div className={"w-full h-full flex items-center justify-center bg-gradient-to-br " + style.gradient + " " + className}>
      <span className={big ? "text-8xl" : "text-5xl"} aria-hidden="true">{experienceEmoji({ activities: exp.activities || [], category: exp.category, name: exp.name })}</span>
    </div>
  );
}

export function ExperienceCard({ exp }: { exp: Experience }) {
  const acts = (exp.activities || []).slice(0, 3);
  return (
    <Link
      href={"/experiences/" + exp.slug}
      className="group bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden hover:border-red-600/40 transition flex flex-col">
      <div className="relative h-40 overflow-hidden">
        <ExperienceArt exp={exp} className="group-hover:scale-105 transition duration-500" />
        <span className="absolute top-3 left-3 text-[11px] font-bold uppercase tracking-wider bg-black/60 text-[#fff] px-2.5 py-1 rounded-full">
          📍 {exp.town}
        </span>
      </div>
      <div className="p-4 flex flex-col flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600 mb-1">{exp.category}</p>
        <h3 className="text-gray-900 font-semibold leading-snug mb-1 line-clamp-2">{exp.name}</h3>
        {exp.area && <p className="text-xs text-gray-500 mb-3 line-clamp-1">{exp.area}</p>}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {acts.map((a) => (
            <span key={a} className="text-[11px] text-gray-600 border border-gray-200 rounded-full px-2 py-0.5">{a}</span>
          ))}
        </div>
        <p className="mt-auto text-sm font-semibold text-gray-900">{priceFromLabel(exp.price_from)}</p>
      </div>
    </Link>
  );
}
