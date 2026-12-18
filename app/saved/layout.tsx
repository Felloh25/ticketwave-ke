import type { Metadata } from "next";

// Personal/private page — kept out of search engines.
export const metadata: Metadata = {
  title: "Saved events",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
