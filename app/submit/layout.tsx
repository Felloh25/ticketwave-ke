import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Share an event — upload a poster",
  description: "Seen an event poster on Instagram, TikTok or WhatsApp? Upload it and we'll add the event to TicketWave KE for everyone.",
  alternates: { canonical: "/submit" },
  openGraph: {
    title: "Share an event — upload a poster",
    description: "Seen an event poster on Instagram, TikTok or WhatsApp? Upload it and we'll add the event for everyone.",
    url: "/submit",
    images: ["/og-default.png"],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
