"use client";
import { useState } from "react";
import Link from "next/link";
import { FiCalendar, FiMapPin, FiStar } from "react-icons/fi";
import { clubStyle, priceShort, type Club } from "@/lib/clubs";

/** The club's photo, or a coloured panel with the category's icon if there's none (or it fails). */
export function ClubArt({ club, className = "", big = false }: { club: Pick<Club, "image_url" | "image_credit" | "category" | "name">; className?: string; big?: boolean }) {
  const [broken, setBroken] = useState(false);
  const style = clubStyle(club.category);
  const Icon = style.icon;
  if (club.image_url && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={club.image_url} alt={club.name} title={club.image_credit || undefined} loading="lazy" onError={() => setBroken(true)} className={"w-full h-full object-cover " + className} />
    );
  }
  return (
    <div className={"w-full h-full flex items-center justify-center bg-gradient-to-br text-[#fff] " + style.gradient + " " + className}>
      <Icon className={big ? "w-28 h-28 opacity-90" : "w-14 h-14 opacity-90"} aria-hidden="true" />
    </div>
  );
}

/** Card for a club: photo, price to join, name, one-liner, when and where they meet. */
export function ClubCard({ club }: { club: Club }) {
  const price = priceShort(club.cost);
  return (
    <article className="group relative flex flex-col bg-gray-50 border border-gray-200 rounded-[18px] overflow-hidden shadow-[0_2px_6px_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.22)] hover:-translate-y-0.5 hover:border-red-600/40 transition duration-300">
      <div className="relative aspect-[16/10] overflow-hidden">
        <ClubArt club={club} className="group-hover:scale-[1.04] transition duration-500" />
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#000]/60 to-transparent" aria-hidden="true" />
        {club.featured && (
          <span className="absolute top-3 left-3 flex items-center gap-1 text-[11px] font-bold bg-[#000]/55 backdrop-blur text-[#fff] px-2.5 py-1 rounded-full">
            <FiStar className="w-3 h-3" /> Popular
          </span>
        )}
        <span className={"absolute bottom-3 left-3 text-xs font-extrabold px-3 py-1.5 rounded-full shadow " +
          (price.free ? "bg-[#4ade80] text-[#052e16]" : price.known ? "bg-[#fff] text-[#111]" : "bg-[#000]/55 backdrop-blur text-[#fff]")}>
          {price.label}
        </span>
      </div>
      <div className="p-4 flex flex-col flex-1">
        <span className="self-start text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-red-600 bg-red-600/12 rounded-full px-2.5 py-[3px] mb-2.5">
          {club.category}
        </span>
        <h3 className="text-base font-bold text-gray-900 leading-snug line-clamp-2 mb-1.5">
          <Link href={"/clubs/" + club.slug} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
            {club.name}
          </Link>
        </h3>
        {club.blurb && <p className="text-sm text-gray-600 line-clamp-2 mb-3">{club.blurb}</p>}
        <div className="mt-auto space-y-1.5 text-[13px] text-gray-500">
          {club.meets && <p className="flex items-center gap-1.5"><FiCalendar className="shrink-0 text-gray-400" /><span className="truncate">{club.meets}</span></p>}
          <p className="flex items-center gap-1.5"><FiMapPin className="shrink-0 text-gray-400" /><span className="truncate">{club.area && club.area !== club.town ? `${club.area}, ${club.town}` : club.town}</span></p>
        </div>
      </div>
    </article>
  );
}
