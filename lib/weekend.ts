// "This weekend" helpers: which days count as the weekend (in Kenyan time),
// and the ready-to-post WhatsApp/Telegram message.
import { cleanEventDate } from "@/lib/event-display";
import { eventDayKeys } from "@/lib/event-dates";

const TZ = "Africa/Nairobi";

export type WeekendDay = { key: string; label: string; short: string };

function nairobiParts(d: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { y: +get("year"), m: +get("month"), d: +get("day"), weekday };
}

/** Friday–Sunday of this week. From Friday on, it starts today instead. */
export function weekendDays(now: Date = new Date()): WeekendDay[] {
  const t = nairobiParts(now);
  // Days from today until Friday (Mon–Thu), or 0 if already the weekend.
  const startOffset = t.weekday >= 1 && t.weekday <= 4 ? 5 - t.weekday : 0;
  const daysUntilSunday = t.weekday === 0 ? 0 : 7 - t.weekday;
  const base = Date.UTC(t.y, t.m - 1, t.d);
  const out: WeekendDay[] = [];
  for (let i = startOffset; i <= daysUntilSunday; i++) {
    const day = new Date(base + i * 86400000);
    const key = day.toISOString().slice(0, 10);
    out.push({
      key,
      label: day.toLocaleDateString("en-KE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "short" }),
      short: day.toLocaleDateString("en-KE", { timeZone: "UTC", weekday: "short" }),
    });
  }
  return out;
}

export function weekendRangeLabel(days: WeekendDay[]): string {
  if (!days.length) return "";
  const fmt = (k: string) =>
    new Date(k + "T00:00:00Z").toLocaleDateString("en-KE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
  return days.length === 1 ? fmt(days[0].key) : `${fmt(days[0].key)} – ${fmt(days[days.length - 1].key)}`;
}

/** The first weekend day the event is on (multi-day events count from the
 *  day they start or from Friday, whichever is later). */
export function eventWeekendDay(date: string, days: WeekendDay[], endDate?: string | null): WeekendDay | undefined {
  const keys = new Set(eventDayKeys({ date, end_date: endDate }));
  return days.find((d) => keys.has(d.key));
}

type MsgEvent = { id: number; title: string; date: string; end_date?: string | null; location: string };
type MsgMatch = { home_team: string; away_team: string; kickoff_at: string; competition: string };

/** The weekly post for a WhatsApp Channel / Telegram channel / Status. */
export function weekendMessage(opts: {
  site: string;
  days: WeekendDay[];
  events: MsgEvent[];
  matches?: MsgMatch[];
  cityName?: string;
  max?: number;
}): string {
  const { site, days, events, matches = [], cityName, max = 10 } = opts;
  const where = cityName ? ` in ${cityName}` : " in Kenya";
  const lines: string[] = [`🔥 *This weekend${where}* (${weekendRangeLabel(days)})`, ""];

  const picked = events.slice(0, max);
  if (picked.length === 0) {
    lines.push("New events are being added — check what's on:");
  }
  for (const d of days) {
    const today = picked.filter((e) => eventWeekendDay(e.date, days, e.end_date)?.key === d.key);
    if (!today.length) continue;
    lines.push(`*${d.label}*`);
    for (const e of today) {
      const time = cleanEventDate(e.date).split(" - ")[1];
      lines.push(`• ${e.title}${time ? ` — ${time}` : ""}, ${e.location}`);
      lines.push(`  ${site}/events/${e.id}`);
    }
    lines.push("");
  }

  if (matches.length) {
    lines.push("⚽ *Big matches*");
    for (const m of matches.slice(0, 4)) {
      const t = new Date(m.kickoff_at).toLocaleString("en-KE", {
        timeZone: TZ, weekday: "short", hour: "numeric", minute: "2-digit", hour12: true,
      });
      lines.push(`• ${m.home_team} vs ${m.away_team} — ${t}`);
    }
    lines.push("");
  }

  if (events.length > picked.length) lines.push(`➕ ${events.length - picked.length} more events this weekend.`);
  lines.push(`👉 See everything: ${site}/this-weekend`);
  return lines.join("\n");
}
