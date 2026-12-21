"use client";
import { createElement, useState } from "react";
import Link from "next/link";
import { FiMapPin, FiStar, FiUsers } from "react-icons/fi";
import { categoryStyle, experienceIcon, priceFromLabel, type Experience } from "@/lib/experiences";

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
    <div className={"w-full h-full flex items-center justify-center bg-gradient-to-br text-[#fff] " + style.gradient + " " + className}>
      {createElement(experienceIcon({ activities: exp.activities || [], category: exp.category, name: exp.name }), { className: big ? "w-28 h-28 opacity-90" : "w-14 h-14 opacity-90", "aria-hidden": true })}
    </div>
  );
}

export function ExperienceCard({ exp }: { exp: Experience }) {
  const acts = (exp.activities || []).slice(0, 3);
  const goodFor = (exp.good_for || []).slice(0, 2);
  return (
    <article className="group relative flex flex-col bg-gray-50 border border-gray-200 rounded-[18px] overflow-hidden shadow-[0_2px_6px_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.22)] hover:-translate-y-0.5 hover:border-red-600/40 hover:shadow-[0_4px_10px_rgba(0,0,0,0.3),0_16px_32px_rgba(0,0,0,0.3)] transition duration-300">
      <div className="relative aspect-[16/10] overflow-hidden">
        <ExperienceArt exp={exp} className="group-hover:scale-[1.04] transition duration-500" />
        {exp.featured && (
          <span className="absolute top-3 right-3 text-[11px] font-bold bg-black/55 backdrop-blur text-[#fff] px-2.5 py-1 rounded-full"><FiStar className="inline -mt-0.5 mr-1 w-3 h-3" aria-hidden="true" />Top pick</span>
        )}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <span className="self-start text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-red-600 bg-red-600/12 rounded-full px-2.5 py-[3px] mb-2.5">
          {exp.category}
        </span>
        <h3 className="text-base font-bold text-gray-900 leading-snug line-clamp-2 mb-1.5">
          <Link href={"/experiences/" + exp.slug} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
            {exp.name}
          </Link>
        </h3>
        {exp.price_from === null || exp.price_from === undefined ? (
          <p className="text-[13px] font-semibold text-gray-500 mb-2.5">Ask the place for prices</p>
        ) : (
          <p className={"text-[17px] font-extrabold mb-2.5 " + (exp.price_from === 0 ? "text-red-600" : "text-gray-900")}>{priceFromLabel(exp.price_from)}</p>
        )}
        {acts.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {acts.map((a) => (
              <span key={a} className="text-[11.5px] font-semibold text-gray-700 bg-gray-100 rounded-md px-2 py-0.5">{a}</span>
            ))}
          </div>
        )}
        <p className="flex items-center gap-1.5 text-[13px] text-gray-500 mb-3 min-w-0">
          <FiMapPin className="shrink-0 text-gray-400" />
          <span className="truncate">{[exp.area, exp.town].filter((x, i, arr) => x && arr.indexOf(x) === i).join(", ")}</span>
        </p>
        {goodFor.length > 0 && (
          <div className="mt-auto pt-3 border-t border-gray-200 flex items-center gap-2 text-[13px] text-gray-600">
            <FiUsers className="shrink-0 text-gray-400" aria-hidden="true" />
            <span className="truncate">Good for {goodFor.join(" & ").toLowerCase()}</span>
          </div>
        )}
      </div>
    </article>
  );
}
