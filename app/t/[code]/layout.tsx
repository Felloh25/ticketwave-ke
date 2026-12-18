import type { Metadata } from "next";

// Ticket pages are private — keep them out of Google.
export const metadata: Metadata = {
  title: "Your ticket | TicketWave KE",
  robots: { index: false, follow: false },
};

export default function TicketLayout({ children }: { children: React.ReactNode }) {
  return children;
}
