"use client";
import { FiUsers } from "react-icons/fi";
import { FaHeart, FaRegHeart, FaWhatsapp } from "react-icons/fa";
import { whatsappShareUrl } from "@/lib/event-social";

type Ev = { id: string | number; title: string; date: string; location: string };

// Cards are often wrapped in a <Link>, so every button here stops the click
// from also opening the event page.
function stop(e: React.MouseEvent) {
  e.preventDefault();
  e.stopPropagation();
}

export function LikeButton({
  liked, count, onToggle, className = "",
}: { liked: boolean; count: number; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={liked ? "Remove from saved events" : "Save this event"}
      aria-pressed={liked}
      onClick={(e) => { stop(e); onToggle(); }}
      className={"flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border transition " +
        (liked
          ? "bg-red-50 border-red-200 text-red-600"
          : "bg-white/90 border-gray-200 text-gray-600 hover:border-red-300 hover:text-red-600") + " " + className}>
      {liked ? <FaHeart /> : <FaRegHeart />}
      {count > 0 && <span>{count}</span>}
    </button>
  );
}

export function GoingCount({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="text-xs font-medium text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full">
      <FiUsers className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />{count} going
    </span>
  );
}

export function WhatsAppButton({ event, label = false }: { event: Ev; label?: boolean }) {
  return (
    <button
      type="button"
      aria-label="Share on WhatsApp"
      onClick={(e) => { stop(e); window.open(whatsappShareUrl(event), "_blank", "noopener,noreferrer"); }}
      className={"flex items-center gap-1.5 text-xs font-semibold rounded-full border border-green-200 text-green-700 bg-green-50 hover:bg-green-100 transition " +
        (label ? "px-4 py-2" : "px-2.5 py-1.5")}>
      <FaWhatsapp className="text-sm" />
      {label && <span>Share on WhatsApp</span>}
    </button>
  );
}
