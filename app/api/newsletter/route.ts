import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { CITIES } from "@/lib/cities";

// POST /api/newsletter {email, city?, website(honeypot)} — join the weekly
// "What's on this weekend" email list.

const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 3600_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  h.n += 1;
  return h.n > 10;
}

export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (typeof b.website === "string" && b.website.trim()) return NextResponse.json({ ok: true }); // bot
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (limited(ip)) return NextResponse.json({ error: "Too many tries — please try again later." }, { status: 429 });

  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 200) : "";
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  const city = typeof b.city === "string" && CITIES.some((c) => c.name === b.city) ? b.city : null;

  const db = getSupabaseAdmin();
  const { data: existing } = await db.from("newsletter_subscribers").select("id, unsubscribed_at").ilike("email", email).maybeSingle();
  if (existing) {
    await db.from("newsletter_subscribers").update({ unsubscribed_at: null, ...(city ? { city } : {}) }).eq("id", existing.id);
    return NextResponse.json({ ok: true, already: !existing.unsubscribed_at });
  }
  const { error } = await db.from("newsletter_subscribers").insert([{ email, city }]);
  if (error) return NextResponse.json({ error: "Couldn't sign you up right now. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
