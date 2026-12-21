import Link from "next/link";
import { FiDownload } from "react-icons/fi";
import { notFound } from "next/navigation";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabasePublic } from "@/lib/supabase-public";
import { findCity, inCity } from "@/lib/cities";
import { sortByEventDate } from "@/lib/event-dates";
import { eventWeekendDay, weekendDays, weekendMessage, weekendRangeLabel } from "@/lib/weekend";
import { siteUrl } from "@/lib/ticket-code";
import { WeekendShare } from "@/components/WeekendShare";

// Admin: the weekly "This weekend" post, ready to paste into the TicketWave
// WhatsApp Channel, Telegram channel or WhatsApp Status.
export const dynamic = "force-dynamic";

const TOWNS = ["nairobi", "mombasa", "kisumu", "nakuru", "eldoret"];

type Row = { id: number; title: string; date: string; end_date: string | null; location: string };

export default async function BroadcastPage({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  if (!(await isAdminRequest())) notFound();
  const { city: slug } = await searchParams;
  const city = slug ? findCity(slug) : undefined;
  const days = weekendDays();
  const db = getSupabasePublic();

  const [evRes, mRes] = await Promise.all([
    db.from("events").select("id, title, date, end_date, location").eq("status", "approved"),
    db
      .from("sports_matches")
      .select("home_team, away_team, kickoff_at, competition, competition_code")
      .in("competition_code", ["PL", "CL"])
      .gte("kickoff_at", days[0].key + "T00:00:00+03:00")
      .lte("kickoff_at", days[days.length - 1].key + "T23:59:59+03:00")
      .order("kickoff_at", { ascending: true }),
  ]);
  const events = sortByEventDate(
    ((evRes.data || []) as Row[]).filter((e) => eventWeekendDay(e.date, days, e.end_date) && (!city || inCity(e.location, city)))
  );
  const site = siteUrl();
  const message = weekendMessage({ site, days, events, matches: mRes.data || [], cityName: city?.name });
  const pageUrl = `${site}/this-weekend${city ? `?city=${city.slug}` : ""}`;

  return (
    <main className="min-h-screen bg-white px-6 py-10">
      <div className="max-w-3xl mx-auto">
        <Link href="/admin" className="text-sm text-gray-500 hover:text-gray-900">← Back to admin</Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-4 mb-1">Weekly broadcast</h1>
        <p className="text-gray-500 text-sm mb-6">
          This weekend&apos;s post ({weekendRangeLabel(days)}) — {events.length} event{events.length === 1 ? "" : "s"}. Copy it into the
          TicketWave WhatsApp Channel, Telegram channel or your Status. Best posted Thursday evening.
        </p>

        <div className="flex flex-wrap gap-2 mb-5">
          <Link href="/admin/broadcast" className={"px-4 py-2 rounded-full text-sm border " + (!city ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600")}>
            All of Kenya
          </Link>
          {TOWNS.map((s) => (
            <Link key={s} href={`/admin/broadcast?city=${s}`} className={"px-4 py-2 rounded-full text-sm border " + (city?.slug === s ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600")}>
              {findCity(s)!.name}
            </Link>
          ))}
        </div>

        <textarea
          readOnly
          value={message}
          rows={Math.min(30, message.split("\n").length + 2)}
          className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm text-gray-900 font-mono leading-relaxed mb-4"
        />
        <WeekendShare message={message} url={pageUrl} />

        <h2 className="text-xl font-bold text-gray-900 mt-12 mb-1">Instagram &amp; TikTok images</h2>
        <p className="text-gray-500 text-sm mb-5">
          Ready-made pictures of this weekend&apos;s top events with their posters. Tap one to open it full size, then save and post.
          Post the feed image on Instagram/Facebook and the story image on Instagram Stories, TikTok or your WhatsApp Status.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-4">
          {[
            { f: "post", label: "Feed post (4:5)" },
            { f: "story", label: "Story / TikTok (9:16)" },
          ].map(({ f, label }) => (
            <a key={f} href={`/api/admin/weekly-image?format=${f}${city ? `&city=${city.slug}` : ""}`} target="_blank" rel="noopener noreferrer"
              className="block border border-gray-200 rounded-2xl overflow-hidden bg-gray-50 hover:border-red-600/40 transition">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/admin/weekly-image?format=${f}${city ? `&city=${city.slug}` : ""}`} alt={label} className="w-full h-auto" loading="lazy" />
              <p className="text-sm font-semibold text-gray-900 px-4 py-3 flex items-center gap-1.5"><FiDownload aria-hidden="true" /> {label}</p>
            </a>
          ))}
        </div>
        <p className="text-xs text-gray-400">Only events with a real poster are used. They can take a few seconds to make.</p>

        <div className="mt-10 border border-gray-200 rounded-2xl p-5 text-sm text-gray-600 leading-relaxed">
          <p className="font-semibold text-gray-900 mb-2">Don&apos;t have a channel yet?</p>
          <p className="mb-2">
            <b>WhatsApp Channel:</b> WhatsApp → Updates tab → <b>+</b> → New channel → name it &ldquo;TicketWave KE&rdquo;. Share the
            channel link on your posters and socials so people can follow.
          </p>
          <p>
            <b>Telegram:</b> Telegram → New Channel → make it public (e.g. t.me/ticketwaveke).
          </p>
        </div>
      </div>
    </main>
  );
}
