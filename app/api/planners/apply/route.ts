import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clientIp, isBot, rateLimited } from "@/lib/guard";

// "Become a planner" applications, saved on the server with a spam trap and
// a limit per visitor. Admin reviews them in the dashboard.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => Math.max(0, Math.min(10_000_000, parseInt(String(v ?? "")) || 0));

export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (isBot(b)) return NextResponse.json({ ok: true });
  if (rateLimited("planner:" + clientIp(request), 5)) {
    return NextResponse.json({ error: "Too many applications — please try again in an hour." }, { status: 429 });
  }
  const name = str(b.name, 100), email = str(b.email, 200).toLowerCase(), phone = str(b.phone, 30);
  if (!name) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });

  // Only a poster already uploaded to our own storage is accepted.
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const image = str(b.eventImage, 500);
  const eventImage = image && base && image.startsWith(base + "/storage/v1/object/public/event-images/") ? image : "";

  const { error } = await getSupabaseAdmin().from("planner_applications").insert([{
    name,
    email,
    phone,
    event_name: str(b.eventName, 200),
    event_type: str(b.eventType, 60),
    event_date: str(b.eventDate, 40),
    event_location: str(b.eventLocation, 200),
    event_price: num(b.eventPrice),
    expected_attendance: num(b.expectedAttendance),
    description: str(b.eventDescription, 4000),
    event_image: eventImage,
    message: str(b.message, 4000),
  }]);
  if (error) {
    console.error("planner application insert failed:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
