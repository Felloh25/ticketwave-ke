import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sports — fixtures, results & sports events in Kenya",
  description: "Premier League, Champions League and top European fixtures and results in Kenyan time, plus FKF Premier League, rugby and races in Kenya.",
  alternates: { canonical: "/sports" },
  openGraph: { title: "Sports — fixtures, results & sports events in Kenya", description: "Premier League, Champions League and top European fixtures and results in Kenyan time, plus FKF Premier League, rugby and races in Kenya.", url: "/sports", images: ["/og-default.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
