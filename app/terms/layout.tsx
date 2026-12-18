import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms for using TicketWave KE.",
  alternates: { canonical: "/terms" },
  openGraph: { title: "Terms of service", description: "The terms for using TicketWave KE.", url: "/terms", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
