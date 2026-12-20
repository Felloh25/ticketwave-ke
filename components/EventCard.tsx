"use client";
import Link from "next/link";
import { FaWhatsapp, FaHeart, FaRegHeart } from "react-icons/fa";
import { FiMapPin } from "react-icons/fi";
import { parseEventDate, eventEnd } from "@/lib/event-dates";
import { cleanEventDate, eventImage, isExternalSource, onEventImageError, priceLabel } from "@/lib/event-display";
import { whatsappShareUrl } from "@/lib/event-social";

export type CardEvent = {
  id: number | string;
  title: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string | null;
  image_url?: string | null;
  source?: string | null;
  ticket_url?: string | null;
  description?: string | null;
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** Who runs/sells the event, for the card footer. */
function organiser(e: CardEvent): { name: string; initial: string; own: boolean } {
  if (!isExternalSource(e.source)) return { name: "TicketWave KE", initial: "TW", own: true };
  if (e.ticket_url && /^https?:\/\//i.test(e.ticket_url)) {
    try {
      const host = new URL(e.ticket_url).hostname.replace(/^www\./, "");
      return { name: host, initial: host[0].toUpperCase(), own: false };
    } catch {}
  }
  if (e.source === "community") return { name: "Shared by the community", initial: "📸", own: false };
  return { name: "Tickets from the organiser", initial: "🎟", own: false };
}

/**
 * The one event card used across the site: photo with a date tile, a
 * category pill, bold title and price, small detail chips, location, and a
 * footer with the organiser plus quick actions.
 */
export function EventCard({
  event,
  liked,
  likes = 0,
  going = 0,
  onToggleLike,
  compact = false,
}: {
  event: CardEvent;
  liked?: boolean;
  likes?: number;
  going?: number;
  onToggleLike?: () => void;
  compact?: boolean;
}) {
  const start = parseEventDate(event.date);
  const end = event.end_date ? eventEnd({ date: event.date, end_date: event.end_date }) : null;
  const multiDay = !!(start && end && end.toDateString() !== start.toDateString());
  const time = cleanEventDate(event.date).split(" - ")[1];
  const href = "/events/" + event.id;
  const org = organiser(event);
  const external = event.ticket_url && /^https?:\/\//i.test(event.ticket_url) ? event.ticket_url : null;
  const reservable = !isExternalSource(event.source) && event.price === 0;
  const price = priceLabel(event, "Free");
  const priceKnown = event.price > 0 || !isExternalSource(event.source);

  const chips: string[] = [];
  if (multiDay && start && end) chips.push(`${Math.round((end.getTime() - start.getTime()) / 86400000) + 1} days`);
  if (time) chips.push(time);
  if (going > 0) chips.push(`${going} going`);

  return (
    <article className="group relative flex flex-col bg-gray-50 border border-gray-200 rounded-[18px] overflow-hidden shadow-[0_2px_6px_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.22)] hover:-translate-y-0.5 hover:border-red-600/40 hover:shadow-[0_4px_10px_rgba(0,0,0,0.3),0_16px_32px_rgba(0,0,0,0.3)] transition duration-300">
      {/* Photo */}
      <div className={"relative overflow-hidden " + (compact ? "aspect-[16/9]" : "aspect-[16/10]")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={eventImage(event.image_url, event.tag || "")}
          onError={onEventImageError(event.tag || "")}
          alt={event.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-[1.04] transition duration-500"
        />
        {start && (
          <div className="absolute top-3 left-3 bg-white/95 backdrop-blur rounded-xl px-2.5 py-1.5 text-center leading-none shadow-md min-w-[46px]">
            <p className="text-[10px] font-extrabold tracking-wider text-red-600">{MONTHS[start.getMonth()]}</p>
            <p className="text-lg font-extrabold text-gray-900 mt-0.5">
              {start.getDate()}
              {multiDay && end && end.getMonth() === start.getMonth() ? <span className="text-xs font-bold">–{end.getDate()}</span> : null}
            </p>
          </div>
        )}
        {onToggleLike && (
          <button
            type="button"
            aria-label={liked ? "Remove from saved events" : "Save this event"}
            aria-pressed={liked}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleLike(); }}
            className={"absolute top-3 right-3 z-10 flex items-center gap-1 h-9 px-3 rounded-full text-xs font-bold backdrop-blur shadow-md transition " +
              (liked ? "bg-red-600 text-white" : "bg-black/55 text-[#fff] hover:bg-black/75")}>
            {liked ? <FaHeart /> : <FaRegHeart />}
            {likes > 0 && <span>{likes}</span>}
          </button>
        )}
      </div>

      {/* Details */}
      <div className={"flex flex-col flex-1 " + (compact ? "p-3.5" : "p-4")}>
        <span className="self-start text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-red-600 bg-red-600/12 rounded-full px-2.5 py-[3px] mb-2.5">
          {event.tag || "Event"}
        </span>
        <h3 className={"font-bold text-gray-900 leading-snug line-clamp-2 mb-1.5 " + (compact ? "text-[15px]" : "text-base")}>
          {/* Stretched link: the whole card opens the event, buttons stay clickable */}
          <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
            {event.title}
          </Link>
        </h3>
        {priceKnown ? (
          <p className={"font-extrabold mb-2.5 " + (event.price > 0 ? "text-gray-900 " : "text-red-600 ") + (compact ? "text-base" : "text-[17px]")}>{price}</p>
        ) : (
          <p className="text-[13px] font-semibold text-gray-500 mb-2.5">Price on organiser&apos;s page</p>
        )}

        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {chips.map((c) => (
              <span key={c} className="text-[11.5px] font-semibold text-gray-700 bg-gray-100 rounded-md px-2 py-0.5">{c}</span>
            ))}
          </div>
        )}

        <p className="flex items-center gap-1.5 text-[13px] text-gray-500 mb-3 min-w-0">
          <FiMapPin className="shrink-0 text-gray-400" />
          <span className="truncate">{event.location}</span>
        </p>

        {!compact && (
          <div className="mt-auto pt-3 border-t border-gray-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className={"w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[10px] font-extrabold " +
                (org.own ? "bg-red-600 text-white" : "bg-gray-200 text-gray-700")}>
                {org.initial}
              </span>
              <span className="text-[13px] font-semibold text-gray-700 truncate">{org.name}</span>
            </div>
            <div className="relative z-10 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Share on WhatsApp"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.open(whatsappShareUrl(event), "_blank", "noopener,noreferrer"); }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-green-700 bg-green-50 border border-green-200 hover:bg-green-100 transition">
                <FaWhatsapp />
              </button>
              {external ? (
                <a href={external} target="_blank" rel="noopener noreferrer"
                  className="text-xs bg-red-600 text-white px-3.5 py-2 rounded-full hover:bg-red-700 transition font-bold">
                  Tickets ↗
                </a>
              ) : reservable ? (
                <Link href={"/tickets?id=" + event.id} className="text-xs bg-red-600 text-white px-3.5 py-2 rounded-full hover:bg-red-700 transition font-bold">
                  Reserve
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
