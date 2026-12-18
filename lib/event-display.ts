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
  return cleaned.replace(/ - (\d{1,2}):(\d{2})(\s*[AaPp][Mm])?$/, (_m, h: string, min: string, ap?: string) => {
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

// Stock photo per category, used when an event's own poster fails to load
// (scraped Instagram/CDN image links often expire after a few days).
export const fallbackByTag: Record<string, string> = {
  Music: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600&q=80",
  Tech: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=600&q=80",
  Food: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&q=80",
  Sports: "https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?w=600&q=80",
  Comedy: "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?w=600&q=80",
  Art: "https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?w=600&q=80",
  Networking: "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=600&q=80",
};

export function fallbackImage(tag: string | null | undefined): string {
  return fallbackByTag[tag || ""] || fallbackByTag.Networking;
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

// onError handler: swap a broken poster for the category photo, once only
// (so a failing fallback can't loop forever).
export function onEventImageError(tag: string | null | undefined) {
  return (e: { currentTarget: HTMLImageElement }) => {
    const img = e.currentTarget;
    if (img.dataset.fallback) return;
    img.dataset.fallback = "1";
    img.src = fallbackImage(tag);
  };
}

type Priced = { price: number; source?: string | null; ticket_url?: string | null };

/** Events listed from other organisers (scraped) can't be booked here. */
export function isExternalEvent(e: Priced): boolean {
  return e.source === "scraped" || Boolean(e.ticket_url);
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
