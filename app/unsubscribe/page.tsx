import { FiCheckCircle, FiHelpCircle } from "react-icons/fi";
import type { Metadata } from "next";
import Link from "next/link";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let ok = false;
  if (token && /^[0-9a-f-]{36}$/i.test(token)) {
    const { data } = await getSupabaseAdmin()
      .from("newsletter_subscribers")
      .update({ unsubscribed_at: new Date().toISOString() })
      .eq("token", token)
      .select("id");
    ok = !!data && data.length > 0;
  }
  return (
    <main className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="max-w-md text-center">
        {ok ? <FiCheckCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" /> : <FiHelpCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />}
        <h1 className="text-2xl font-bold text-gray-900 mb-2">{ok ? "You're unsubscribed" : "Link not recognised"}</h1>
        <p className="text-gray-500 text-sm mb-6">
          {ok
            ? "You won't get the weekly email any more. You can join again from the bottom of any page."
            : "This unsubscribe link didn't work. If you keep getting emails, reply to one and we'll remove you."}
        </p>
        <Link href="/this-weekend" className="inline-block bg-red-600 text-white font-bold px-6 py-3 rounded-full">See this weekend</Link>
      </div>
    </main>
  );
}
