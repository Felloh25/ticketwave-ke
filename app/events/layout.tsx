import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Events in Kenya — concerts, parties, festivals & more",
    template: "%s | TicketWave KE",
  },
  description: "Browse upcoming events across Kenya: concerts, parties, festivals, campus events, comedy, food fests and more. Filter by city, date and category.",
  alternates: { canonical: "/events" },
  openGraph: { title: "Events in Kenya — concerts, parties, festivals & more", description: "Browse upcoming events across Kenya: concerts, parties, festivals, campus events, comedy, food fests and more. Filter by city, date and category.", url: "/events", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
