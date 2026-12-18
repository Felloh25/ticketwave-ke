// Shared helpers for showing events on the site.

// Some scraped events were saved with the time literally set to "null"
// (e.g. "Thu, Dec 31 - null"). Strip any empty/placeholder time so the
// card just shows the day.
export function cleanEventDate(date: string | null | undefined): string {
  if (!date) return "";
  return date
    .replace(/\s*-\s*(null|undefined|none|n\/a|tba|tbc)?\s*$/i, "")
    .trim();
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

export function eventImage(url: string | null | undefined, tag: string | null | undefined): string {
  return url && /^https?:\/\//i.test(url.trim()) ? url : fallbackImage(tag);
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
