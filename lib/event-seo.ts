import { cleanEventDate, eventDateRange, isAvatarImage, isExternalEvent } from "@/lib/event-display";
import { eventStartISO } from "@/lib/event-dates";
import { siteUrl } from "@/lib/ticket-code";

export type SeoEvent = {
  id: number;
  title: string;
  description: string | null;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string | null;
  image_url: string | null;
  source: string | null;
  ticket_url: string | null;
  created_at?: string | null;
};

/** A real poster we can show in link previews (WhatsApp, X...), or null. */
export function previewImage(e: SeoEvent): string | null {
  const url = (e.image_url || "").trim();
  if (!/^https?:\/\//i.test(url) || isAvatarImage(url)) return null;
  return url;
}

export function eventSummary(e: SeoEvent): string {
  const when = eventDateRange(e.date, e.end_date);
  const price = e.price > 0 ? `KES ${e.price.toLocaleString()}` : e.source === "scraped" ? "" : "Free entry";
  const lead = [when, e.location, price].filter(Boolean).join(" · ");
  const about = (e.description || "").replace(/\s+/g, " ").trim();
  const text = about ? `${lead}. ${about}` : `${lead}. Find out more and share it on TicketWave KE.`;
  return text.length > 200 ? text.slice(0, 197).trimEnd() + "…" : text;
}

/** schema.org Event data so the event can show up in Google's event results. */
export function eventJsonLd(e: SeoEvent): Record<string, unknown> | null {
  const start = eventStartISO(e.date);
  if (!start) return null;
  const page = `${siteUrl()}/events/${e.id}`;
  const parts = (e.location || "").split(",").map((s) => s.trim()).filter(Boolean);
  const town = parts.length > 1 ? parts[parts.length - 1].replace(/kenya/i, "").trim() || parts[parts.length - 2] : parts[0];
  const own = !isExternalEvent(e);

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    description: (e.description || "").trim() || `${e.title} — ${cleanEventDate(e.date)} at ${e.location}.`,
    startDate: start,
    // Google wants an end; without one we say 3 hours after the start.
    endDate: (e.end_date && eventStartISO(e.end_date)) || threeHoursAfter(start),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: e.location,
      address: {
        "@type": "PostalAddress",
        addressLocality: town || e.location,
        addressCountry: "KE",
      },
    },
    image: [previewImage(e) || `${siteUrl()}/og-default.png`],
    url: page,
  };

  // Only state a price we actually know.
  if (e.price > 0 || own) {
    data.offers = {
      "@type": "Offer",
      price: e.price,
      priceCurrency: "KES",
      availability: "https://schema.org/InStock",
      url: e.ticket_url || page,
      ...(e.created_at ? { validFrom: new Date(e.created_at).toISOString() } : {}),
    };
  }
  // Who runs it: us for our own events; for others, the site selling the
  // tickets (we don't know the organiser's name, and won't make one up).
  if (own) {
    data.organizer = { "@type": "Organization", name: "TicketWave KE", url: siteUrl() };
  } else {
    const host = hostOf(e.ticket_url);
    if (host) data.organizer = { "@type": "Organization", name: host, url: e.ticket_url };
  }
  return data;
}

function threeHoursAfter(iso: string): string {
  if (/^\d{4}-\d\d-\d\d$/.test(iso)) return iso; // all-day: ends the same day
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return iso;
  // Keep the same "+03:00" style as the start.
  const m = iso.match(/([+-]\d\d:\d\d|Z)$/);
  const off = m ? m[1] : "+03:00";
  const mins = off === "Z" ? 0 : (off[0] === "-" ? -1 : 1) * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4, 6)));
  const local = new Date(t + 3 * 3600_000 + mins * 60_000).toISOString().slice(0, 19);
  return local + (off === "Z" ? "Z" : off);
}

function hostOf(url: string | null): string | null {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}
