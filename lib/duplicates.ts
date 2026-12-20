import { eventDayKey, titlesLookSame } from "@/lib/event-dates";

export type DupEvent = {
  id: number;
  title: string;
  date: string;
  location: string;
  price: number;
  tag: string;
  image_url: string | null;
  source: string | null;
  ticket_url: string | null;
  description: string | null;
  status: string | null;
  created_at: string;
  bookings?: number;
};

export type DupGroup = { keepId: number; events: DupEvent[] };

/** How good a copy is — the best one in each group is kept. */
export function copyScore(e: DupEvent): number {
  let s = 0;
  if ((e.bookings || 0) > 0) s += 10;
  if (e.status === "approved") s += 3;
  if (e.source !== "scraped" && e.source !== "community") s += 4;
  if (e.image_url && /^https?:\/\//.test(e.image_url)) s += 3;
  if (/\s-\s*\d/.test(e.date || "")) s += 2;
  if (e.ticket_url) s += 1;
  s += Math.min((e.description || "").length / 200, 2);
  return s;
}

/** Events on the same day with similar titles are grouped together. */
export function findDuplicateGroups(events: DupEvent[]): DupGroup[] {
  const parent = events.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const days = events.map((e) => eventDayKey(e.date));
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      if (days[i] && days[i] === days[j] && titlesLookSame(events[i].title, events[j].title)) {
        parent[find(j)] = find(i);
      }
    }
  }
  const byRoot = new Map<number, DupEvent[]>();
  events.forEach((e, i) => {
    const r = find(i);
    byRoot.set(r, [...(byRoot.get(r) || []), e]);
  });
  return [...byRoot.values()]
    .filter((g) => g.length > 1)
    .map((g) => {
      const sorted = [...g].sort(
        (a, b) => copyScore(b) - copyScore(a) || a.created_at.localeCompare(b.created_at)
      );
      return { keepId: sorted[0].id, events: sorted };
    })
    .sort((a, b) => b.events.length - a.events.length);
}
