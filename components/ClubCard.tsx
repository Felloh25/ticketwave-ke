import Link from "next/link";
import { FiMapPin } from "react-icons/fi";
import { clubStyle, type Club } from "@/lib/clubs";

/** Colourful card for a club: category art, name, one-liner, when they meet and the cost. */
export function ClubCard({ club }: { club: Club }) {
  const style = clubStyle(club.category);
  const free = /^free\b/i.test(club.cost || "");
  return (
    <article className="group relative flex flex-col bg-gray-50 border border-gray-200 rounded-[18px] overflow-hidden shadow-[0_2px_6px_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.22)] hover:-translate-y-0.5 hover:border-red-600/40 transition duration-300">
      <div className={"relative h-28 bg-gradient-to-br flex items-center px-5 " + style.gradient}>
        <span className="text-5xl drop-shadow group-hover:scale-110 transition" aria-hidden="true">{style.emoji}</span>
        <span className="absolute -right-3 -bottom-6 text-[110px] opacity-15 select-none" aria-hidden="true">{style.emoji}</span>
        <div className="absolute top-3 right-3 flex gap-1.5">
          {club.featured && <span className="text-[11px] font-bold bg-[#000]/45 backdrop-blur text-[#fff] px-2.5 py-1 rounded-full">⭐ Popular</span>}
          {free && <span className="text-[11px] font-bold bg-[#fff] text-[#065f46] px-2.5 py-1 rounded-full">Free</span>}
        </div>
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
          {club.meets && <p className="flex items-center gap-1.5"><span aria-hidden="true">🗓️</span><span className="truncate">{club.meets}</span></p>}
          <p className="flex items-center gap-1.5"><FiMapPin className="shrink-0 text-gray-400" /><span className="truncate">{club.area && club.area !== club.town ? `${club.area}, ${club.town}` : club.town}</span></p>
        </div>
      </div>
    </article>
  );
}
