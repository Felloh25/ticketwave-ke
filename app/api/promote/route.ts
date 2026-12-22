import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { rateLimited } from "@/lib/plans";
import { findPlan } from "@/lib/featured";

// POST /api/promote — an organiser asks to have their event featured.
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (str(b.company, 50)) return NextResponse.json({ ok: true }); // bots
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (rateLimited("promo:" + ip, 6)) return NextResponse.json({ error: "Too many requests — try again later." }, { status: 429 });

  const name = str(b.name, 80);
  const contact = str(b.contact, 120);
  const plan = findPlan(str(b.plan, 30));
  const eventId = Number(b.event_id);
  const eventText = str(b.event_text, 300);
  if (name.length < 2) return NextResponse.json({ error: "Please add your name." }, { status: 400 });
  if (contact.length < 7) return NextResponse.json({ error: "Please add a phone number or email we can reach you on." }, { status: 400 });
  if (!plan) return NextResponse.json({ error: "Please pick a plan." }, { status: 400 });
  if (!(Number.isInteger(eventId) && eventId > 0) && eventText.length < 3) {
    return NextResponse.json({ error: "Please pick your event, or paste its name or link." }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  let validEvent: number | null = null;
  if (Number.isInteger(eventId) && eventId > 0) {
    const { data } = await db.from("events").select("id").eq("id", eventId).eq("status", "approved").maybeSingle();
    validEvent = data ? eventId : null;
  }
  const { data: saved, error } = await db.from("promo_requests").insert([{
    event_id: validEvent,
    event_text: eventText || null,
    name,
    contact,
    plan: plan.id,
    message: str(b.message, 600) || null,
  }]).select("id").single();
  if (error) return NextResponse.json({ error: "Couldn't send it. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true, requestId: saved?.id ?? null, price: plan.price });
}
