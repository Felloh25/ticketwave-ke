"use client";
import { useEffect, useRef } from "react";
import { eventImage, onEventImageError } from "@/lib/event-display";

/** Event poster with the retry + category-card fallback, for server pages.
 *  On server-rendered pages an image can fail before the page's JavaScript
 *  starts (so onError never fires); the check on mount catches that. */
export function EventImg({ src, tag, alt, className }: { src: string | null; tag: string | null; alt: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) onEventImageError(tag)({ currentTarget: img });
  }, [tag]);
  return <img ref={ref} src={eventImage(src, tag)} onError={onEventImageError(tag)} alt={alt} loading="lazy" className={className} />;
}
