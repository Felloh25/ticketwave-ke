// Featured (paid) listings: an event is pinned to the top of the homepage,
// Events and its town page until `featured_until`.

export type PromoPlan = { id: string; name: string; price: number; days: number; perks: string[] };

// Prices in KSh — change them here.
export const PROMO_PLANS: PromoPlan[] = [
  {
    id: "week",
    name: "Featured week",
    price: 500,
    days: 7,
    perks: ["Pinned at the top of the homepage", "First on Events and on your town's page", "\"Featured\" badge on your event"],
  },
  {
    id: "week-social",
    name: "Featured week + social",
    price: 1000,
    days: 7,
    perks: ["Everything in Featured week", "In our weekly Instagram & TikTok post", "In the Thursday email and WhatsApp list"],
  },
];

export function findPlan(id: string) {
  return PROMO_PLANS.find((p) => p.id === id);
}

export function isFeatured(e: { featured_until?: string | null }, now: number = Date.now()): boolean {
  return !!e.featured_until && new Date(e.featured_until).getTime() > now;
}

/** Featured events first, otherwise keeping the order given. */
export function featuredFirst<T extends { featured_until?: string | null }>(list: T[]): T[] {
  const now = Date.now();
  return [...list.filter((e) => isFeatured(e, now)), ...list.filter((e) => !isFeatured(e, now))];
}
