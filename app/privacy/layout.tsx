import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How TicketWave KE handles your data.",
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Privacy policy", description: "How TicketWave KE handles your data.", url: "/privacy", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
