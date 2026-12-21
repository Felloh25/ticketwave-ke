"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { COLLECTIONS } from "@/lib/collections";
import type { CollectionCover } from "@/lib/collections-data";

/** Photo tiles for the Ideas lists. Fetches covers itself when not given. */
export function CollectionTiles({ covers: given }: { covers?: CollectionCover[] }) {
  const [fetched, setFetched] = useState<CollectionCover[] | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const covers = given || fetched;

  useEffect(() => {
    if (given) return;
    let alive = true;
    fetch("/api/collections")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && Array.isArray(d)) setFetched(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, [given]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      {COLLECTIONS.map((c) => {
        const cover = covers?.find((x) => x.slug === c.slug);
        if (cover && cover.count === 0) return null;
        const photo = cover?.image && !broken[c.slug] ? cover.image : null;
        return (
          <Link key={c.slug} href={"/collections/" + c.slug}
            className={"group relative overflow-hidden rounded-[20px] p-5 min-h-[170px] md:min-h-[200px] flex flex-col justify-end bg-gradient-to-br text-[#fff] hover:-translate-y-0.5 transition shadow-[0_10px_24px_rgba(0,0,0,0.3)] " + c.gradient}>
            {photo ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" title={cover?.credit || undefined} loading="lazy"
                  onError={() => setBroken((b) => ({ ...b, [c.slug]: true }))}
                  className="absolute inset-0 w-full h-full object-cover transition duration-500 group-hover:scale-105" />
                <span className={"absolute inset-0 bg-gradient-to-br opacity-40 mix-blend-multiply " + c.gradient} aria-hidden="true" />
                <span className="absolute inset-0 bg-gradient-to-t from-[#000]/85 via-[#000]/35 to-transparent" aria-hidden="true" />
              </>
            ) : (
              <span className="absolute -top-2 -right-1 text-7xl opacity-30 select-none" aria-hidden="true">{c.emoji}</span>
            )}
            <span className="relative text-2xl mb-1 drop-shadow" aria-hidden="true">{c.emoji}</span>
            <span className="relative text-lg font-extrabold leading-tight drop-shadow">{c.title}</span>
            {cover && <span className="relative text-xs text-[#fff]/85 mt-1">{cover.count} ideas</span>}
          </Link>
        );
      })}
    </div>
  );
}
