// The Thursday "What's on this weekend" email: picks the events for each
// subscriber's town and builds the email. Sent by /api/cron/weekly-email.
import { CITIES, inCity, type City } from "@/lib/cities";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { cleanEventDate, isAvatarImage, placeLabel, priceLabel } from "@/lib/event-display";
import { featuredFirst, isFeatured } from "@/lib/featured";
import { eventWeekendDay, weekendRangeLabel, type WeekendDay } from "@/lib/weekend";

export type WeeklyEvent = {
  id: number;
  title: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string | null;
  image_url: string | null;
  source: string | null;
  ticket_url: string | null;
  featured_until?: string | null;
};

export const WEEKLY_EVENT_COLUMNS = "id, title, date, end_date, location, price, tag, image_url, source, ticket_url, featured_until";

const MAX_EVENTS = 8;
const MIN_TOWN_EVENTS = 3; // fewer than this in their town → add events from elsewhere

export function cityByName(name: string | null | undefined): City | undefined {
  return name ? CITIES.find((c) => c.name === name) : undefined;
}

/** This weekend's events, featured first. With a town: that town's events,
 *  topped up from the rest of Kenya when the town has only a few. */
export function pickEvents(all: WeeklyEvent[], days: WeekendDay[], city?: City) {
  const weekend = featuredFirst(
    sortByEventDate(all.filter((e) => isEventUpcoming(e) && eventWeekendDay(e.date, days, e.end_date)))
  );
  if (!city) return { local: weekend.slice(0, MAX_EVENTS), more: [] as WeeklyEvent[], total: weekend.length };
  const local = weekend.filter((e) => inCity(e.location, city));
  const more = local.length < MIN_TOWN_EVENTS ? weekend.filter((e) => !local.includes(e)).slice(0, MAX_EVENTS - local.length) : [];
  return { local: local.slice(0, MAX_EVENTS), more, total: local.length };
}

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function poster(e: WeeklyEvent): string | null {
  const u = (e.image_url || "").trim();
  return /^https:\/\//i.test(u) && !isAvatarImage(u) ? u : null;
}

function eventRow(e: WeeklyEvent, site: string, days: WeekendDay[]): string {
  const day = eventWeekendDay(e.date, days, e.end_date);
  const time = cleanEventDate(e.date).split(" - ")[1];
  const when = [day?.label, time].filter(Boolean).join(", ");
  const url = `${site}/events/${e.id}?utm_source=email&utm_medium=weekly`;
  const img = poster(e);
  const badge = isFeatured(e)
    ? `<span style="display:inline-block;background:#facc15;color:#000;font-size:10px;font-weight:800;letter-spacing:1px;padding:2px 6px;border-radius:4px;margin-bottom:4px;">FEATURED</span><br>`
    : "";
  return `
  <tr><td style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.08);">
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;"><tr>
      ${img ? `<td style="width:84px;vertical-align:top;padding-right:14px;"><a href="${esc(url)}"><img src="${esc(img)}" width="84" height="84" alt="" style="display:block;width:84px;height:84px;object-fit:cover;border-radius:12px;border:0;"></a></td>` : ""}
      <td style="vertical-align:top;">
        ${badge}<a href="${esc(url)}" style="color:#fff;font-size:15px;font-weight:700;text-decoration:none;line-height:1.3;">${esc(e.title)}</a>
        <div style="color:#9ca3af;font-size:13px;margin-top:4px;">${esc(when)}</div>
        <div style="color:#9ca3af;font-size:13px;">${esc(placeLabel(e.location))}</div>
        <div style="color:#4ade80;font-size:13px;font-weight:700;margin-top:4px;">${esc(priceLabel(e))}</div>
      </td>
    </tr></table>
  </td></tr>`;
}

export function buildWeeklyEmail(opts: {
  site: string;
  days: WeekendDay[];
  all: WeeklyEvent[];
  city?: City;
  unsubscribeUrl: string;
}) {
  const { site, days, all, city, unsubscribeUrl } = opts;
  const { local, more, total } = pickEvents(all, days, city);
  const where = city ? city.name : "Kenya";
  const range = weekendRangeLabel(days);
  const subject = local.length
    ? `This weekend in ${where}: ${local[0].title}${local.length > 1 ? ` + ${total - 1} more` : ""}`
    : `What's on this weekend in ${where} (${range})`;
  const pageUrl = `${site}/this-weekend${city ? `?city=${city.slug}` : ""}`;
  const hubUrl = city ? `${site}/${city.slug}` : `${site}/towns`;

  const section = (title: string, list: WeeklyEvent[]) =>
    list.length
      ? `<div style="color:#4ade80;font-size:12px;font-weight:800;letter-spacing:2px;margin:22px 0 4px;">${esc(title.toUpperCase())}</div>
         <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">${list.map((e) => eventRow(e, site, days)).join("")}</table>`
      : "";

  const empty = !local.length && !more.length
    ? `<p style="color:#d1d5db;font-size:14px;">New events are still being added for this weekend. Have a look at what's on, or find a place to go or a club to join.</p>`
    : "";

  const button = (href: string, label: string, primary: boolean) =>
    `<a href="${esc(href)}" style="display:inline-block;margin:6px 4px;padding:12px 20px;border-radius:999px;font-size:14px;font-weight:700;text-decoration:none;${primary ? "background:#4ade80;color:#000;" : "background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.15);"}">${esc(label)}</a>`;

  const html = `<!DOCTYPE html><html><body style="margin:0;background:#0a0a0a;">
  <div style="background:#0a0a0a;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background:#111;border:1px solid rgba(255,255,255,0.1);border-radius:24px;padding:28px;">
      <div style="margin-bottom:20px;">
        <img src="${site}/logo-mark.png" width="32" height="32" alt="" style="display:inline-block;width:32px;height:32px;border:0;vertical-align:middle;">
        <span style="color:#fff;font-size:18px;font-weight:bold;vertical-align:middle;margin-left:8px;">TicketWave<span style="color:#4ade80;">KE</span></span>
      </div>
      <h1 style="color:#fff;font-size:24px;line-height:1.25;margin:0 0 6px;">This weekend in ${esc(where)}</h1>
      <div style="color:#9ca3af;font-size:14px;">${esc(range)}</div>
      ${empty}
      ${section(city ? `In ${city.name}` : "Top picks", local)}
      ${section(local.length ? "Elsewhere in Kenya" : "Around Kenya", more)}
      <div style="text-align:center;margin-top:26px;">
        ${button(pageUrl, "See everything this weekend", true)}
        ${button(hubUrl, city ? `More in ${city.name}` : "Pick your town", false)}
      </div>
      <p style="color:#6b7280;font-size:13px;text-align:center;margin-top:22px;">
        Going with friends? Open any event and tap <b style="color:#d1d5db;">Plan with friends</b> to see who's in.
      </p>
    </div>
    <p style="max-width:560px;margin:18px auto 0;color:#6b7280;font-size:12px;text-align:center;line-height:1.6;">
      You're getting this because you joined the weekly email on TicketWave KE.<br>
      <a href="${esc(unsubscribeUrl)}" style="color:#9ca3af;">Unsubscribe</a> · <a href="${esc(site)}" style="color:#9ca3af;">ticketwave.co.ke</a>
    </p>
  </div></body></html>`;

  const textLines = [`This weekend in ${where} (${range})`, ""];
  for (const e of [...local, ...more]) {
    const day = eventWeekendDay(e.date, days, e.end_date);
    textLines.push(`- ${e.title} — ${day?.label || cleanEventDate(e.date)}, ${placeLabel(e.location)}`);
    textLines.push(`  ${site}/events/${e.id}`);
  }
  textLines.push("", `See everything: ${pageUrl}`, "", `Unsubscribe: ${unsubscribeUrl}`);

  return { subject, html, text: textLines.join("\n"), count: local.length + more.length };
}
