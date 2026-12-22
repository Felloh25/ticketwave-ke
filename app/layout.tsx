import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import SiteShell from "@/components/SiteShell";
import { siteUrl } from "@/lib/ticket-code";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION =
  "Find concerts, parties, festivals, campus events, movie nights, sports and more across Kenya. Reserve free events and get your ticket QR code instantly.";

// Titles, descriptions and link previews (WhatsApp, X, Facebook...) for the
// whole site. Pages can override these with their own layout/metadata.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "TicketWave KE | Discover Events in Kenya",
    template: "%s | TicketWave KE",
  },
  description: DESCRIPTION,
  applicationName: "TicketWave KE",
  keywords: [
    "events in Kenya", "Nairobi events", "things to do in Nairobi", "concerts Kenya",
    "events this weekend Nairobi", "Mombasa events", "Kisumu events", "campus events Kenya",
    "movie nights Nairobi", "tickets Kenya",
  ],
  openGraph: {
    type: "website",
    siteName: "TicketWave KE",
    locale: "en_KE",
    url: "/",
    title: "TicketWave KE | Discover Events in Kenya",
    description: DESCRIPTION,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "TicketWave KE — events across Kenya" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TicketWave KE | Discover Events in Kenya",
    description: DESCRIPTION,
    images: ["/og-default.png"],
  },
  alternates: { canonical: "/" },
  // Google Search Console: paste the code from its "HTML tag" option into
  // the NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION environment variable on Vercel.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0a0a",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen flex flex-col bg-white text-gray-900">
        <SiteShell>{children}</SiteShell>
        <Analytics />
      </body>
    </html>
  );
}
