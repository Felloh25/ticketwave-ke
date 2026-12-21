import type { Metadata } from "next";
import Link from "next/link";
import { SuggestClubForm } from "@/components/SuggestClubForm";

export const metadata: Metadata = {
  title: "Add a club or community",
  description: "Run a running club, hiking group, book club or community in Kenya? Add it to TicketWave for free so new members can find you.",
  alternates: { canonical: "/clubs/suggest" },
};

export default function SuggestClubPage() {
  return (
    <main className="min-h-screen bg-white px-4 sm:px-6 py-10">
      <div className="max-w-2xl mx-auto">
        <Link href="/clubs" className="text-sm text-gray-500 hover:text-gray-900">← All clubs</Link>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight text-gray-900 mt-3 mb-2">Add a club 👥</h1>
        <p className="text-gray-500 text-sm mb-8">Running club, hiking group, book club, tech community, open mic… Tell us about it and we&apos;ll list it for free.</p>
        <SuggestClubForm />
      </div>
    </main>
  );
}
