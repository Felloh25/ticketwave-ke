import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clientIp, isBot, rateLimited } from "@/lib/guard";

// Event reviews, saved on the server: one review per visitor per event a day,
// a few an hour at most, and no links (the usual spam).
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const LINK = /(https?:\/\/|www\.|\.(com|net|org|xyz|top|ru)\b)/i;

export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (isBot(b)) return NextResponse.json({ error: "Couldn't post your review." }, { status: 400 });
  const ip = clientIp(request);
  const eventId = Number(b.eventId);
  const name = str(b.name, 60), comment = str(b.comment, 600);
  const rating = Number(b.rating);
  if (!Number.isInteger(eventId) || eventId <= 0) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (!name) return NextResponse.json({ error: "Please add your name." }, { status: 400 });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return NextResponse.json({ error: "Please pick a rating from 1 to 5." }, { status: 400 });
  if (comment.length < 3) return NextResponse.json({ error: "Please write a short review." }, { status: 400 });
  if (LINK.test(comment) || LINK.test(name)) return NextResponse.json({ error: "Reviews can't include links." }, { status: 400 });
  if (rateLimited("review:" + ip, 5) || rateLimited(`review:${ip}:${eventId}`, 1, 86_400_000)) {
    return NextResponse.json({ error: "You've already reviewed this — thanks!" }, { status: 429 });
  }

  const db = getSupabaseAdmin();
  const { data: event } = await db.from("events").select("id").eq("id", eventId).eq("status", "approved").maybeSingle();
  if (!event) return NextResponse.json({ error: "This event isn't available." }, { status: 404 });

  const { data, error } = await db.from("event_reviews").insert([{ event_id: eventId, name, rating, comment }]).select().single();
  if (error) {
    console.error("review insert failed:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, review: data });
}
