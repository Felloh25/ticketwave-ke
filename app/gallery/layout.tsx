import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Past events gallery",
  description: "Look back at recent events listed on TicketWave KE.",
  alternates: { canonical: "/gallery" },
  openGraph: { title: "Past events gallery", description: "Look back at recent events listed on TicketWave KE.", url: "/gallery", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
