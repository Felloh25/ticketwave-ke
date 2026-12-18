import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Movies — now showing & coming soon in Kenya",
  description: "Films in Kenyan cinemas now, upcoming releases with trailers, and movie nights happening around Kenya.",
  alternates: { canonical: "/movies" },
  openGraph: { title: "Movies — now showing & coming soon in Kenya", description: "Films in Kenyan cinemas now, upcoming releases with trailers, and movie nights happening around Kenya.", url: "/movies", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
