import Link from "next/link";
import { FiDownload } from "react-icons/fi";
import { WeeklyEmailTools } from "@/components/WeeklyEmailTools";
import { notFound } from "next/navigation";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

type Sub = { id: number; email: string; city: string | null; created_at: string; unsubscribed_at: string | null };

function joinedThisWeek(list: Sub[]): number {
  const since = Date.now() - 7 * 86400000;
  return list.filter((s) => new Date(s.created_at).getTime() >= since).length;
}

export default async function SubscribersPage() {
  if (!(await isAdminRequest())) notFound();
  const { data, error } = await getSupabaseAdmin()
    .from("newsletter_subscribers")
    .select("id, email, city, created_at, unsubscribed_at")
    .order("created_at", { ascending: false });
  const all = (data || []) as Sub[];
  const active = all.filter((s) => !s.unsubscribed_at);
  const week = joinedThisWeek(active);
  const towns: Record<string, number> = {};
  active.forEach((s) => (towns[s.city || "All of Kenya"] = (towns[s.city || "All of Kenya"] || 0) + 1));

  return (
    <main className="min-h-screen bg-white px-6 py-10">
      <div className="max-w-3xl mx-auto">
        <Link href="/admin" className="text-sm text-gray-500 hover:text-gray-900">← Back to admin</Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-4 mb-1">Email subscribers</h1>
        <p className="text-gray-500 text-sm mb-6">People who asked for the weekly &ldquo;What&apos;s on this weekend&rdquo; email.</p>
        {error && <p className="text-sm text-rose-400 mb-4">Couldn&apos;t load the list — has the newsletter SQL been run in Supabase?</p>}

        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { n: active.length, l: "Subscribed" },
            { n: week, l: "New this week" },
            { n: all.length - active.length, l: "Unsubscribed" },
          ].map((s) => (
            <div key={s.l} className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
              <p className="text-2xl font-bold text-gray-900">{s.n}</p>
              <p className="text-xs text-gray-500">{s.l}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {Object.entries(towns).sort((a, b) => b[1] - a[1]).map(([t, n]) => (
            <span key={t} className="text-xs border border-gray-200 rounded-full px-3 py-1 text-gray-600">{t}: {n}</span>
          ))}
        </div>

        <WeeklyEmailTools />

        {/* A plain link on purpose: it downloads a file, not a page. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/api/admin/subscribers" className="inline-flex items-center gap-1.5 bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-full mb-8"><FiDownload aria-hidden="true" /> Download list (CSV)</a>

        <div className="flex flex-col divide-y divide-gray-200 border border-gray-200 rounded-2xl">
          {all.length === 0 && <p className="text-sm text-gray-500 p-4">No subscribers yet.</p>}
          {all.slice(0, 300).map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className={"truncate " + (s.unsubscribed_at ? "text-gray-400 line-through" : "text-gray-900")}>{s.email}</span>
              <span className="text-xs text-gray-500 whitespace-nowrap">{s.city || "All of Kenya"} · {s.created_at.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
