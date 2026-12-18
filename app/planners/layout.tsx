import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "List your event for free — for event planners",
  description: "Organising an event in Kenya? List it on TicketWave KE for free, reach young people across the country and check guests in with QR tickets.",
  alternates: { canonical: "/planners" },
  openGraph: { title: "List your event for free — for event planners", description: "Organising an event in Kenya? List it on TicketWave KE for free, reach young people across the country and check guests in with QR tickets.", url: "/planners", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
