import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { SUBMIT_CATEGORIES } from "@/lib/poster-reader";
import { fallbackImage } from "@/lib/event-display";
import { eventDayKey, titlesLookSame } from "@/lib/event-dates";

// POST /api/submit/event — someone shares an event (from a poster they saw,
// or typed in by hand).
// It's saved as "pending": nothing goes live until an admin approves it.

const FOREIGN = /\b(usa|united states|uk|london|dubai|lagos|accra|kampala|kigali|dar es salaam|johannesburg|phoenix|texas)\b/i;

function displayDate(ymd: string, time: string | null): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const base = new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "2-digit" });
  return time ? `${base} - ${time}` : base;
}

export async function POST(request: NextRequest) {
  let b: Record<string, unknown> = {};
  try {
    b = await request.json();
  } catch {}

  // Bots fill every field, people never see this one.
  if (typeof b.website === "string" && b.website.trim()) return NextResponse.json({ ok: true });

  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const title = str(b.title, 150);
  const date = str(b.date, 10);
  const time = str(b.time, 20) || null;
  const endDateRaw = str(b.end_date, 10);
  const endTime = str(b.end_time, 20) || null;
  const venue = str(b.venue, 120);
  const town = str(b.town, 60);
  const description = str(b.description, 600);
  const category = SUBMIT_CATEGORIES.includes(String(b.category)) ? String(b.category) : "Music";
  const priceNum = Number(b.price);
  const price = Number.isFinite(priceNum) && priceNum >= 0 && priceNum < 1_000_000 ? Math.round(priceNum) : 0;
  const link = typeof b.link === "string" && /^https?:\/\//i.test(b.link.trim()) ? b.link.trim().slice(0, 500) : null;
  const imageUrl = str(b.image_url, 500);

  // Checks
  if (title.length < 3) return NextResponse.json({ error: "Please add the event name." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Please add the event date." }, { status: 400 });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  const yearAhead = new Date(Date.now() + 366 * 86400000).toISOString().slice(0, 10);
  if (date < today) return NextResponse.json({ error: "That date has already passed." }, { status: 400 });
  if (date > yearAhead) return NextResponse.json({ error: "We only list events in the next 12 months." }, { status: 400 });
  if (endDateRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDateRaw) || endDateRaw < date) return NextResponse.json({ error: "The end date is before the start date." }, { status: 400 });
    if (new Date(endDateRaw).getTime() - new Date(date).getTime() > 60 * 86400000) return NextResponse.json({ error: "Events can run for at most 60 days." }, { status: 400 });
  }
  if (!venue && !town) return NextResponse.json({ error: "Please add where the event is." }, { status: 400 });
  if (FOREIGN.test(`${venue} ${town}`)) return NextResponse.json({ error: "We only list events in Kenya." }, { status: 400 });
  if (b.confirm !== true) return NextResponse.json({ error: "Please confirm this is a public event." }, { status: 400 });
  const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/event-images/submissions/`;
  // The poster is optional (people can type the details themselves), but if
  // one is sent it must be one uploaded through this page.
  if (imageUrl && !imageUrl.startsWith(storagePrefix)) return NextResponse.json({ error: "Please upload the poster again." }, { status: 400 });
  if (!imageUrl && description.length < 20) {
    return NextResponse.json({ error: "Without a poster, please add a short description (what, who's performing, etc.)." }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const displayed = displayDate(date, time);

  // Already listed (or already submitted)?
  const { data: existing } = await db.from("events").select("id, title, date, status").in("status", ["approved", "pending"]);
  const day = eventDayKey(displayed);
  const dup = (existing || []).find((e: { title: string; date: string }) => eventDayKey(e.date) === day && titlesLookSame(e.title, title));
  if (dup) {
    return NextResponse.json({
      ok: true,
      duplicate: true,
      event_id: dup.status === "approved" ? dup.id : null,
      message: dup.status === "approved" ? "Good news — this event is already on TicketWave." : "Thanks! Someone already shared this event and it's waiting for review.",
    });
  }

  const location = [venue, town].filter(Boolean).join(", ");
  const row = {
    title,
    description,
    date: displayed,
    // Multi-day events, or a known finishing time on the same day
    end_date: endDateRaw && (endDateRaw > date || endTime) ? displayDate(endDateRaw, endTime) : !endDateRaw && endTime ? displayDate(date, endTime) : null,
    location,
    price,
    tag: category,
    image_url: imageUrl || fallbackImage(category),
    ticket_url: link,
    source: "community",
    status: "pending",
  };
  let { error } = await db.from("events").insert([row]);
  if (error?.code === "23514") {
    // The database only allows certain source values: fall back to
    // "scraped", which the site treats the same way (another organiser's event).
    ({ error } = await db.from("events").insert([{ ...row, source: "scraped" }]));
  }
  if (error) {
    console.error("submit event failed:", error);
    return NextResponse.json({ error: "Something went wrong saving the event. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, message: "Thanks! We'll check the event and it should appear on TicketWave soon." });
}
