// Event dates are stored as display text, e.g. "Thu, Dec 31",
// "Wed, Dec 23 - 22:00", "Thu, Dec 24 - 7:00 PM" or "Sat, Dec 26, 2026 - 12:00 AM".
// These helpers turn that text into real dates so events can be sorted.

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** Start of the event (local time), or null if the text can't be read. */
export function parseEventDate(dateStr: string | null | undefined, now: Date = new Date()): Date | null {
  const text = (dateStr || "").trim();
  const m = text.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?/);
  if (!m) return null;
  const month = MONTHS[m[1].toLowerCase()];
  const day = parseInt(m[2], 10);
  if (month === undefined || !day) return null;

  let year = m[3] ? parseInt(m[3], 10) : now.getFullYear();
  if (!m[3]) {
    // No year written: an event more than ~6 months "ago" is really next year.
    const candidate = new Date(year, month, day);
    if (candidate.getTime() < now.getTime() - 1000 * 60 * 60 * 24 * 180) year += 1;
  }

  let hours = 0, minutes = 0;
  const t = text.slice(m.index! + m[0].length).match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (t) {
    hours = parseInt(t[1], 10);
    minutes = t[2] ? parseInt(t[2], 10) : 0;
    const ampm = t[3]?.toLowerCase();
    if (ampm === "pm" && hours < 12) hours += 12;
    if (ampm === "am" && hours === 12) hours = 0;
    if (hours > 23 || minutes > 59) { hours = 0; minutes = 0; }
  }
  return new Date(year, month, day, hours, minutes);
}

/** The calendar day only, e.g. "2026-12-31" — used to group duplicates. */
export function eventDayKey(dateStr: string | null | undefined): string | null {
  const d = parseEventDate(dateStr);
  if (!d) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** True unless the event's day is already over. Unreadable dates count as upcoming. */
export function isUpcoming(dateStr: string | null | undefined, now: Date = new Date()): boolean {
  const d = parseEventDate(dateStr, now);
  if (!d) return true;
  const endOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
  return endOfDay.getTime() >= now.getTime();
}

/** Soonest first; events with unreadable dates go last. */
export function sortByEventDate<T extends { date: string }>(events: T[]): T[] {
  const now = new Date();
  return [...events].sort((a, b) => {
    const da = parseEventDate(a.date, now)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const db = parseEventDate(b.date, now)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return da - db;
  });
}

// ---- Duplicate detection (same idea as the scraper's titles_look_same) ----

const TITLE_STOPWORDS = new Set([
  "the", "a", "an", "and", "of", "at", "in", "on", "for", "with", "to", "from",
  "event", "events", "show", "party", "night", "live", "edition", "official",
  "festival", "fest", "celebration", "concert", "kenya", "nairobi", "mombasa",
  "kisumu", "nakuru", "eldoret", "machakos", "ksh", "kes", "days", "day",
  "2025", "2026", "2027",
]);

export function titleWords(title: string): Set<string> {
  const words = (title || "").toLowerCase().match(/[a-z0-9]+/g) || [];
  return new Set(words.filter((w) => w.length > 1 && !TITLE_STOPWORDS.has(w) && !/^\d+$/.test(w)));
}

export function titlesLookSame(a: string, b: string): boolean {
  const wa = titleWords(a), wb = titleWords(b);
  if (!wa.size || !wb.size) return false;
  // "Churchill Cross Over" vs "Churchill Crossover"
  const ja = [...wa].join(""), jb = [...wb].join("");
  if (ja === jb) return true;
  let shared = 0;
  wa.forEach((w) => { if (wb.has(w)) shared++; });
  if (shared === wa.size && shared === wb.size) return true;
  if (shared === Math.min(wa.size, wb.size) && shared >= 1 && Math.min(wa.size, wb.size) <= 2) return true;
  return shared >= 2 && shared / Math.min(wa.size, wb.size) >= 0.5;
}

/** Start time for Google's Event markup, in Kenyan time (UTC+3), e.g.
 *  "2026-12-31T19:00:00+03:00", or just "2026-12-31" when no time is set. */
export function eventStartISO(dateStr: string | null | undefined): string | null {
  const d = parseEventDate(dateStr);
  if (!d) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const hasTime = /\s-\s*\d/.test(dateStr || "");
  return hasTime ? `${day}T${p(d.getHours())}:${p(d.getMinutes())}:00+03:00` : day;
}

// ---- Multi-day events ("end_date" uses the same text format as "date") ----

type Dated = { date: string; end_date?: string | null };

/** When the event ends: the end date if there is one (end of that day when no
 *  time is given), otherwise the end of the start day. */
export function eventEnd(e: Dated, now: Date = new Date()): Date | null {
  const start = parseEventDate(e.date, now);
  const raw = parseEventDate(e.end_date, now);
  const base = raw && start && raw.getTime() >= start.getTime() ? raw : start;
  if (!base) return null;
  if (raw && base === raw && /\s-\s*\d/.test(e.end_date || "")) return raw;
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), 23, 59, 59);
}

/** Upcoming or still going on (a festival that started yesterday still counts). */
export function isEventUpcoming(e: Dated, now: Date = new Date()): boolean {
  if (!parseEventDate(e.date, now)) return true;
  const end = eventEnd(e, now);
  return !end || end.getTime() >= now.getTime();
}

/** Every calendar day the event runs on, e.g. ["2027-03-04", ..., "2027-03-07"] (max 31). */
export function eventDayKeys(e: Dated): string[] {
  const start = parseEventDate(e.date);
  if (!start) return [];
  const end = eventEnd(e) || start;
  const keys: string[] = [];
  const d = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (d.getTime() <= end.getTime() && keys.length < 31) {
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    d.setDate(d.getDate() + 1);
  }
  return keys;
}
