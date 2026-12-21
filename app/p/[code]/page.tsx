import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FiCalendar, FiMapPin } from "react-icons/fi";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { isPlanCode } from "@/lib/plans";
import type { PlanAnswer } from "@/lib/plan-answers";
import { eventDateRange, eventImage, isAvatarImage, priceLabel, placeLabel } from "@/lib/event-display";
import { isEventUpcoming } from "@/lib/event-dates";
import { EventImg } from "@/components/EventImg";
import { PlanBoard } from "@/components/PlanBoard";

export const dynamic = "force-dynamic";

type PlanEvent = {
  id: number;
  title: string;
  date: string;
  end_date: string | null;
  location: string;
  price: number;
  tag: string | null;
  image_url: string | null;
  source: string | null;
  ticket_url: string | null;
  status: string;
};

const getPlan = cache(async (code: string) => {
  if (!isPlanCode(code)) return null;
  const db = getSupabaseAdmin();
  const { data: plan } = await db.from("plans").select("code, event_id, title, host_name").eq("code", code).maybeSingle();
  if (!plan) return null;
  const [{ data: ev }, { data: resp }] = await Promise.all([
    db.from("events").select("id, title, date, end_date, location, price, tag, image_url, source, ticket_url, status").eq("id", plan.event_id).maybeSingle(),
    db.from("plan_responses").select("name, answer, updated_at").eq("plan_code", code).order("updated_at"),
  ]);
  if (!ev) return null;
  return {
    plan,
    event: ev as PlanEvent,
    responses: (resp || []).map((r) => ({ name: r.name as string, answer: r.answer as PlanAnswer, me: false })),
  };
});

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const data = await getPlan(code);
  if (!data) return { title: "Plan not found", robots: { index: false } };
  const { plan, event, responses } = data;
  const going = responses.filter((r) => r.answer === "in").length;
  const who = plan.host_name ? `${plan.host_name} is going` : "Your friends are planning to go";
  const title = `Are you in? ${event.title}`;
  const description = `${who} to ${event.title} · ${eventDateRange(event.date, event.end_date).split(" · ")[0]}${going > 1 ? ` · ${going} in so far` : ""}. Tap to answer.`;
  const img = event.image_url && !isAvatarImage(event.image_url) ? event.image_url : eventImage(null, event.tag || "");
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, images: [{ url: img, alt: event.title }] },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}

export default async function PlanPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const data = await getPlan(code);
  if (!data) notFound();
  const { plan, event, responses } = data;
  const over = event.status !== "approved" || !isEventUpcoming(event);
  const heading = plan.title || (plan.host_name ? `${plan.host_name}'s plan` : "Who's coming?");
  const when = eventDateRange(event.date, event.end_date);
  const shareText = `${plan.host_name ? plan.host_name + " is" : "We're"} going to ${event.title} (${when.split(" · ")[0]}). Are you in?`;

  return (
    <main className="min-h-screen bg-white px-4 sm:px-6 py-8">
      <div className="max-w-2xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-widest text-red-600 mb-1">Plan with friends</p>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-5">{heading}</h1>

        {/* The event */}
        <Link href={"/events/" + event.id}
          className="flex gap-4 items-center bg-gray-50 border border-gray-200 rounded-[20px] p-3 mb-6 hover:border-red-600/40 transition">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden shrink-0">
            <EventImg src={event.image_url} tag={event.tag || ""} alt={event.title} className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-red-600 bg-red-600/12 rounded-full px-2.5 py-[3px]">{event.tag || "Event"}</span>
            <h2 className="text-gray-900 font-bold leading-snug mt-2 mb-1.5 line-clamp-2">{event.title}</h2>
            <p className="flex items-center gap-1.5 text-[13px] text-gray-600 mb-1"><FiCalendar className="shrink-0" /> {when}</p>
            <p className="flex items-center gap-1.5 text-[13px] text-gray-500 min-w-0"><FiMapPin className="shrink-0" /><span className="truncate">{placeLabel(event.location)}</span></p>
            <p className="text-sm font-bold text-gray-900 mt-1.5">{priceLabel(event, "Free")}</p>
          </div>
        </Link>

        {over ? (
          <div className="text-center border border-dashed border-gray-300 rounded-3xl py-10 px-6">
            <FiCalendar className="w-9 h-9 mx-auto mb-2 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 font-semibold mb-1">This event has passed</p>
            <p className="text-gray-500 text-sm mb-5">Find something new to plan with your friends.</p>
            <Link href="/this-weekend" className="inline-block bg-red-600 text-white font-bold px-6 py-3 rounded-full">See this weekend</Link>
          </div>
        ) : (
          <PlanBoard code={plan.code} initial={responses} shareText={shareText} />
        )}

        <p className="text-center text-xs text-gray-400 mt-8">
          Made with <Link href="/" className="text-red-600">TicketWave KE</Link> · find things to do across Kenya
        </p>
      </div>
    </main>
  );
}
