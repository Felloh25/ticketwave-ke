"use client";
import { FiClock } from "react-icons/fi";
import { useEffect, useState } from "react";
import { eventEnd, parseEventDate } from "@/lib/event-dates";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "Starts in 3 days 4 hrs 12 mins" ticking down, "Happening now" while the
 *  event is on, nothing once it's over. */
export function Countdown({ date, endDate }: { date: string; endDate?: string | null }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const first = setTimeout(() => setNow(new Date()), 0);
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  if (!now) return null;
  const start = parseEventDate(date, now);
  if (!start) return null;
  const hasTime = /\s-\s*\d/.test(date);
  // Without a known end, treat a timed event as "on" for 6 hours after it starts.
  const end = endDate || !hasTime ? eventEnd({ date, end_date: endDate }, now) : new Date(start.getTime() + 6 * 3600000);

  if (now >= start && end && now <= end) {
    return (
      <div className="inline-flex items-center gap-2 text-sm font-semibold text-red-600 bg-red-600/10 border border-red-600/30 rounded-full px-4 py-2 mb-6">
        <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" /> Happening now
      </div>
    );
  }
  if (now >= start) return null;

  const ms = start.getTime() - now.getTime();
  let text: string;
  if (!hasTime) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((start.getTime() - today.getTime()) / 86400000);
    text = days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
  } else {
    const days = Math.floor(ms / 86400000);
    const hrs = Math.floor((ms % 86400000) / 3600000);
    const mins = Math.floor((ms % 3600000) / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    text =
      days > 0
        ? `Starts in ${plural(days, "day")} ${hrs} hrs ${mins} mins`
        : `Starts in ${hrs} hrs ${mins} mins ${secs} secs`;
  }

  return (
    <div className="inline-flex items-center gap-2 text-sm font-semibold text-gray-900 bg-gray-50 border border-gray-200 rounded-full px-4 py-2 mb-6 tabular-nums">
      <FiClock className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />{text}
    </div>
  );
}
