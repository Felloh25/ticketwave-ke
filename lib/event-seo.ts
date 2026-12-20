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
    ...(e.end_date && eventStartISO(e.end_date) ? { endDate: eventStartISO(e.end_date) } : {}),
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
    };
  }
  if (own) {
    data.organizer = { "@type": "Organization", name: "TicketWave KE", url: siteUrl() };
  }
  return data;
}
