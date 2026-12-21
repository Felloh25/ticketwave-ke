import Link from "next/link";
import { COLLECTIONS } from "@/lib/collections";

export function CollectionTiles({ counts }: { counts?: number[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      {COLLECTIONS.map((c, i) => (counts && counts[i] === 0 ? null : (
        <Link key={c.slug} href={"/collections/" + c.slug}
          className={"relative overflow-hidden rounded-[20px] p-5 min-h-[150px] flex flex-col justify-end bg-gradient-to-br text-[#fff] hover:-translate-y-0.5 transition shadow-[0_10px_24px_rgba(0,0,0,0.3)] " + c.gradient}>
          <span className="absolute -top-2 -right-1 text-7xl opacity-30 select-none" aria-hidden="true">{c.emoji}</span>
          <span className="text-3xl mb-2" aria-hidden="true">{c.emoji}</span>
          <span className="text-lg font-extrabold leading-tight">{c.title}</span>
          {counts && <span className="text-xs text-[#fff]/80 mt-1">{counts[i]} ideas</span>}
        </Link>
      )))}
    </div>
  );
}
