// Shared helpers for showing events on the site.

// Some scraped events were saved with the time literally set to "null"
// (e.g. "Thu, Dec 31 - null"). Strip any empty/placeholder time so the
// card just shows the day.
export function cleanEventDate(date: string | null | undefined): string {
  if (!date) return "";
  const cleaned = date
    .replace(/\s*-\s*(null|undefined|none|n\/a|tba|tbc)?\s*$/i, "")
    .trim();
  // Show every time the same way: "22:00" and "10:00 PM" both become "10:00 PM",
  // "07:00 PM" becomes "7:00 PM".
  return cleaned.replace(/ - (\d{1,2}):(\d{2})(?::\d{2})?(\s*[AaPp][Mm])?$/, (_m, h: string, min: string, ap?: string) => {
    let hour = parseInt(h, 10);
    let suffix = ap ? ap.trim().toUpperCase() : "";
    if (!suffix) {
      if (hour > 23) return " - " + h + ":" + min;
      suffix = hour >= 12 ? "PM" : "AM";
      hour = hour % 12 || 12;
    } else {
      hour = hour % 12 || 12;
    }
    return ` - ${hour}:${min} ${suffix}`;
  });
}

/** "Thu, Mar 04 – Sun, Mar 07 · 11:00 AM – 8:00 PM" for multi-day events,
 *  "Sat, Jan 09 · 7:00 PM – 11:00 PM" when only an end time is known,
 *  or the plain date otherwise. */
export function eventDateRange(date: string | null | undefined, end: string | null | undefined): string {
  const start = cleanEventDate(date);
  const fin = cleanEventDate(end);
  if (!fin) return start;
  const [sDay, sTime] = start.split(" - ");
  const [eDay, eTime] = fin.split(" - ");
  const times = sTime && eTime ? `${sTime} – ${eTime}` : sTime || (eTime ? `until ${eTime}` : "");
  const sameDay = sDay.replace(/,?\s*\d{4}$/, "") === eDay.replace(/,?\s*\d{4}$/, "");
  const days = sameDay ? sDay : `${sDay} – ${eDay}`;
  return times ? `${days} · ${times}` : days;
}

// Branded card per category (public/fallbacks/*.svg), shown when an event
// has no poster or its poster won't load. Hosted on our own site so the
// backup itself can never break.
const FALLBACK_TAGS = ["Music", "Tech", "Food", "Sports", "Art", "Comedy", "Networking", "Family", "Education", "Travel", "Movies"];

export function fallbackImage(tag: string | null | undefined): string {
  const t = FALLBACK_TAGS.includes(tag || "") ? (tag as string) : "Networking";
  return "/fallbacks/" + t.toLowerCase() + ".svg";
}

// Profile pictures/avatars that the scraper once saved as "posters"
// (e.g. Google's big coloured-letter account pictures).
const AVATAR_PATTERNS = [
  /googleusercontent\.com\/a-?\//i,
  /\/t51\.2885-19\//i,
  /[/_]s150x150[/_]/i,
  /gravatar\.com/i,
  /ui-avatars\.com/i,
  /avatar/i,
  /profile[_-]?pic/i,
];

export function isAvatarImage(url: string | null | undefined): boolean {
  return Boolean(url) && AVATAR_PATTERNS.some((p) => p.test(url!));
}

export function eventImage(url: string | null | undefined, tag: string | null | undefined): string {
  return url && /^https?:\/\//i.test(url.trim()) && !isAvatarImage(url) ? url : fallbackImage(tag);
}

// onError handler: try the poster once more (it may have just been
// uploaded, or the network hiccupped), then swap to the category card.
export function onEventImageError(tag: string | null | undefined) {
  return (e: { currentTarget: HTMLImageElement }) => {
    const img = e.currentTarget;
    if (img.dataset.fallback) return;
    if (!img.dataset.retried) {
      img.dataset.retried = "1";
      const original = img.src;
      setTimeout(() => {
        img.src = original + (original.includes("?") ? "&" : "?") + "r=1";
      }, 1500);
      return;
    }
    img.dataset.fallback = "1";
    img.src = fallbackImage(tag);
  };
}

type Priced = { price: number; source?: string | null; ticket_url?: string | null };

/** Events not run through TicketWave — found by the scraper ("scraped") or
 *  shared by the public from a poster ("community") — can't be booked here. */
export const EXTERNAL_SOURCES = ["scraped", "community"];

export function isExternalSource(source: string | null | undefined): boolean {
  return EXTERNAL_SOURCES.includes(source || "");
}

export function isExternalEvent(e: Priced): boolean {
  return isExternalSource(e.source) || Boolean(e.ticket_url);
}

/** Only our own free events say "Free". A scraped event with price 0 just
 *  means the scraper couldn't find a price. */
export function priceLabel(e: Priced, freeText = "Free"): string {
  if (e.price > 0) return "KES " + e.price.toLocaleString();
  return e.source === "scraped" ? "See organiser" : freeText;
}

export function isFreeOwnEvent(e: Priced): boolean {
  return e.price === 0 && e.source !== "scraped";
}

/** "TBA" / "To be confirmed" / "Online" as words people understand. */
export function placeLabel(location: string | null | undefined): string {
  const loc = (location || "").trim();
  if (!loc || /^(tba|tbc|to be (announced|confirmed)!?)$/i.test(loc)) return "Venue to be announced";
  if (/^(online|online event|virtual)$/i.test(loc)) return "Online event";
  return loc
    .replace(/&amp;/g, "&")
    .replace(/(,\s*NA)+\s*$/, "") // some ticket sites add ", NA" for a missing region
    .replace(/^(tba|to be confirmed!?),\s*/i, "Venue TBA, ");
}
