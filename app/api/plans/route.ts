import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { cleanName, hashToken, newPlanCode, rateLimited } from "@/lib/plans";

// POST /api/plans {event_id, host_name?, title?, token} -> { code }
// Makes a shareable "who's coming?" plan for an event. The host is counted as "in".
export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (rateLimited("plan:" + ip, 20)) return NextResponse.json({ error: "Too many plans — try again later." }, { status: 429 });

  const eventId = Number(b.event_id);
  const host = cleanName(b.host_name);
  const title = cleanName(b.title, 50);
  const token = typeof b.token === "string" && b.token.length >= 16 ? b.token.slice(0, 100) : "";
  if (!Number.isInteger(eventId) || eventId <= 0) return NextResponse.json({ error: "Unknown event" }, { status: 400 });

  const db = getSupabaseAdmin();
  const { data: ev } = await db.from("events").select("id").eq("id", eventId).eq("status", "approved").maybeSingle();
  if (!ev) return NextResponse.json({ error: "This event isn't available." }, { status: 404 });

  let code = "";
  for (let i = 0; i < 5; i++) {
    code = newPlanCode();
    const { error } = await db.from("plans").insert([{ code, event_id: eventId, host_name: host || null, title: title || null }]);
    if (!error) break;
    if (error.code !== "23505") return NextResponse.json({ error: "Couldn't make the plan. Please try again." }, { status: 500 });
    code = "";
  }
  if (!code) return NextResponse.json({ error: "Couldn't make the plan. Please try again." }, { status: 500 });

  if (host && token) {
    await db.from("plan_responses").insert([{ plan_code: code, name: host, answer: "in", token_hash: hashToken(token) }]);
  }
  return NextResponse.json({ ok: true, code });
}
