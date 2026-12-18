import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reserve free event tickets",
  description: "Reserve your spot at free events across Kenya and get your QR ticket instantly.",
  alternates: { canonical: "/tickets" },
  openGraph: { title: "Reserve free event tickets", description: "Reserve your spot at free events across Kenya and get your QR ticket instantly.", url: "/tickets", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
