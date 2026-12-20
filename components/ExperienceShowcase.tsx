"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FiMapPin, FiArrowRight, FiNavigation, FiPause, FiPlay } from "react-icons/fi";
import { mapsUrl, type Experience } from "@/lib/experiences";

/**
 * Big photo slider of featured things to do (inspired by KenyaBuzz
 * Experiences): location badge, big title, address, "From KSh" box,
 * Directions / View details, and a strip of thumbnails to jump between.
 */
export function ExperienceShowcase({ items }: { items: Experience[] }) {
  const slides = items.filter((e) => e.image_url).slice(0, 6);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0); // restarts the progress bar

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setTimeout(() => {
      setI((n) => (n + 1) % slides.length);
      setTick((k) => k + 1);
    }, 6000);
    return () => clearTimeout(t);
  }, [i, paused, slides.length]);

  if (slides.length === 0) return null;
  const go = (n: number) => {
    setI(n);
    setTick((k) => k + 1);
  };
  const e = slides[Math.min(i, slides.length - 1)];
  const where = [e.area, e.town].filter((x, k, arr) => x && arr.indexOf(x) === k).join(", ");

  return (
    <div
      className="relative h-[480px] md:h-[520px] rounded-[24px] overflow-hidden border border-gray-200 shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}>
      {/* Photos (cross-fade) */}
      {slides.map((s, k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={s.id}
          src={s.image_url || ""}
          alt={s.name}
          className={"absolute inset-0 w-full h-full object-cover transition-opacity duration-700 " + (k === i ? "opacity-100" : "opacity-0")}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

      {/* Price box (only when we know the price) */}
      {e.price_from !== null && e.price_from !== undefined && (
      <div className="absolute top-5 right-5 bg-black/60 backdrop-blur border border-[#fff]/10 rounded-2xl px-4 py-3 text-[#fff]">
        <p className="text-[10px] uppercase tracking-widest text-[#fff]/70">{e.price_from ? "From" : "Entry"}</p>
        <p className="text-2xl font-black tracking-tight leading-none mt-1">
          {e.price_from ? "KSh " + e.price_from.toLocaleString("en-KE") : "Free"}
        </p>
        {e.open_hours && <p className="text-[11px] text-red-600 mt-1.5">● {e.open_hours}</p>}
      </div>
      )}

      {/* Text */}
      <div className="absolute left-6 right-6 md:left-10 bottom-[130px] md:bottom-[140px] lg:bottom-12 lg:right-[46%] text-[#fff]">
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider bg-black/40 border border-red-600/50 text-red-600 rounded-md px-2.5 py-1">
            <FiMapPin /> {e.town}
          </span>
          <span className="text-[11px] font-extrabold uppercase tracking-wider bg-black/40 border border-red-600/50 text-red-600 rounded-md px-2.5 py-1">
            {(e.activities || [])[0] || e.category}
          </span>
        </div>
        <h3 className="text-4xl md:text-6xl font-black uppercase tracking-tight leading-[0.95] mb-3 drop-shadow-lg line-clamp-2">
          {e.name}
        </h3>
        {where && (
          <p className="flex items-center gap-2 text-sm text-[#fff]/85 mb-6">
            <FiMapPin className="shrink-0" /> {where}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <a href={mapsUrl(e)} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 bg-red-600 text-white font-bold px-5 py-3 rounded-xl hover:bg-red-700 transition">
            <FiNavigation /> Directions
          </a>
          <Link href={"/experiences/" + e.slug}
            className="flex items-center gap-2 border border-[#fff]/70 text-[#fff] font-bold px-5 py-3 rounded-xl hover:bg-[#fff]/10 transition">
            View details <FiArrowRight />
          </Link>
        </div>
      </div>

      {/* Thumbnails + progress */}
      {slides.length > 1 && (
        <div className="absolute right-4 md:right-6 bottom-4 md:bottom-6 left-4 md:left-10 lg:left-auto lg:max-w-[52%]">
          <div className="flex items-center gap-2 mb-2">
            <div className="flex-1 h-1 rounded-full bg-[#fff]/25 overflow-hidden">
              <div
                key={tick + (paused ? "-p" : "")}
                className="h-full bg-red-600"
                style={{ width: paused ? "0%" : undefined, animation: paused ? "none" : "tw-progress 6s linear forwards" }}
              />
            </div>
            <button
              type="button"
              aria-label={paused ? "Play" : "Pause"}
              onClick={() => setPaused((p) => !p)}
              className="w-8 h-8 rounded-full bg-black/60 border border-[#fff]/20 text-[#fff] flex items-center justify-center">
              {paused ? <FiPlay /> : <FiPause />}
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(k)}
                aria-label={"Show " + s.name}
                className={"relative shrink-0 w-24 md:w-28 h-14 md:h-16 rounded-lg overflow-hidden border-2 transition " +
                  (k === i ? "border-red-600" : "border-transparent opacity-70 hover:opacity-100")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image_url || ""} alt="" className="w-full h-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-black/60 text-[#fff] text-[10px] font-bold px-1 py-0.5 truncate">{s.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <style>{`@keyframes tw-progress { from { width: 0% } to { width: 100% } }`}</style>
    </div>
  );
}
