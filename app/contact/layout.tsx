import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Get in touch with TicketWave KE about events, listings, partnerships or ticket issues.",
  alternates: { canonical: "/contact" },
  openGraph: { title: "Contact us", description: "Get in touch with TicketWave KE about events, listings, partnerships or ticket issues.", url: "/contact", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
