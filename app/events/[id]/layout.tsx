import type { Metadata } from "next";
import { cache } from "react";
import { getSupabasePublic } from "@/lib/supabase-public";
import { eventDateRange } from "@/lib/event-display";
import { eventJsonLd, eventSummary, previewImage, type SeoEvent } from "@/lib/event-seo";

// The event page itself is interactive (client side). This layout adds what
// search engines and link previews need: a proper title and description, the
// event poster as the WhatsApp/X preview image, and Google's Event markup.

const getEvent = cache(async (id: string): Promise<SeoEvent | null> => {
  if (!/^\d+$/.test(id)) return null;
  const { data } = await getSupabasePublic()
    .from("events")
    .select("id, title, description, date, end_date, location, price, tag, image_url, source, ticket_url, created_at")
    .eq("id", Number(id))
    .eq("status", "approved")
    .maybeSingle();
  return (data as SeoEvent) || null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const event = await getEvent(id);
  if (!event) return { title: "Event not found", robots: { index: false } };

  const title = `${event.title} — ${eventDateRange(event.date, event.end_date).split(" · ")[0]}`;
  const description = eventSummary(event);
  const image = previewImage(event);
  const images = image ? [{ url: image, alt: event.title }] : [{ url: "/og-default.png", width: 1200, height: 630, alt: "TicketWave KE" }];

  return {
    title,
    description,
    alternates: { canonical: `/events/${event.id}` },
    openGraph: { type: "website", title, description, url: `/events/${event.id}`, images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

export default async function EventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await getEvent(id);
  const jsonLd = event ? eventJsonLd(event) : null;
  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // "<" is escaped so event text can never close the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      {children}
    </>
  );
}
