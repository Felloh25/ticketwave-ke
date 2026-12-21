import type { Metadata } from "next";
import Link from "next/link";
import type { IconType } from "react-icons";
import { FiCalendar, FiCompass, FiMapPin, FiPlusCircle, FiStar, FiUsers, FiZap } from "react-icons/fi";
import { FaWhatsapp, FaTiktok } from "react-icons/fa6";
import { LogoMark } from "@/components/LogoMark";
import { getSupabasePublic } from "@/lib/supabase-public";
import { isEventUpcoming } from "@/lib/event-dates";
import { eventWeekendDay, weekendDays } from "@/lib/weekend";
import { SOCIAL_LINKS } from "@/lib/social";

// The link for social media bios (TikTok, Instagram, WhatsApp...):
// ticketwave.co.ke/links — one page with the main buttons.
export const revalidate = 1800;

const title = "TicketWave KE — links";
const description = "What's on in Kenya: events this weekend, things to do, clubs to join. List or feature your event.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/links" },
  openGraph: { title, description, url: "/links", images: ["/og-default.png"] },
};

async function weekendCount(): Promise<number> {
  const days = weekendDays();
  const { data } = await getSupabasePublic().from("events").select("date, end_date").eq("status", "approved");
  return ((data || []) as { date: string; end_date?: string | null }[]).filter(
    (e) => isEventUpcoming(e) && eventWeekendDay(e.date, days, e.end_date)
  ).length;
}

type Btn = { href: string; label: string; sub?: string; Icon: IconType; external?: boolean; primary?: boolean };

export default async function LinksPage() {
  const count = await weekendCount();
  const buttons: Btn[] = [
    { href: "/this-weekend", label: "What's on this weekend", sub: count ? `${count} event${count === 1 ? "" : "s"} across Kenya` : "Updated every day", Icon: FiZap, primary: true },
    { href: "/events", label: "All upcoming events", Icon: FiCalendar },
    { href: "/towns", label: "Events in your town", sub: "Nairobi, Mombasa, Kisumu, Nakuru and more", Icon: FiMapPin },
    { href: "/experiences", label: "Things to do & places to go", Icon: FiCompass },
    { href: "/clubs", label: "Clubs & communities to join", Icon: FiUsers },
    { href: "/submit", label: "List your event (free)", sub: "For organisers", Icon: FiPlusCircle },
    { href: "/promote", label: "Feature your event at the top", Icon: FiStar },
  ];
  if (SOCIAL_LINKS.whatsapp) buttons.push({ href: SOCIAL_LINKS.whatsapp, label: "Chat with us on WhatsApp", Icon: FaWhatsapp, external: true });
  if (SOCIAL_LINKS.tiktok) buttons.push({ href: SOCIAL_LINKS.tiktok, label: "Follow on TikTok", Icon: FaTiktok, external: true });

  const cls = (primary?: boolean) =>
    "flex items-center gap-3 w-full rounded-2xl px-5 py-4 transition " +
    (primary
      ? "bg-red-600 text-white hover:bg-red-500 shadow-lg shadow-red-600/20"
      : "bg-gray-50 border border-gray-200 text-gray-900 hover:border-red-600/40 hover:bg-gray-100");

  return (
    <main className="min-h-screen bg-white px-4 py-10">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <LogoMark size={72} className="mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            TicketWave<span className="text-red-600">KE</span>
          </h1>
          <p className="text-gray-500 text-sm mt-2">Events, things to do and clubs across Kenya. Find your plan for the weekend.</p>
        </div>

        <div className="flex flex-col gap-3">
          {buttons.map(({ href, label, sub, Icon, external, primary }) => {
            const inner = (
              <>
                <Icon size={20} className="flex-shrink-0" aria-hidden="true" />
                <span className="flex flex-col text-left min-w-0">
                  <span className="font-bold text-[15px] leading-tight">{label}</span>
                  {sub && <span className={"text-xs mt-0.5 " + (primary ? "text-white/80" : "text-gray-500")}>{sub}</span>}
                </span>
              </>
            );
            return external ? (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={cls(primary)}>{inner}</a>
            ) : (
              <Link key={label} href={href} className={cls(primary)}>{inner}</Link>
            );
          })}
        </div>

      </div>
    </main>
  );
}
