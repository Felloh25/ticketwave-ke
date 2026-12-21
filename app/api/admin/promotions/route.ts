import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";

// Admin-only: featured listings.
//   GET  -> requests, featured events, upcoming events to pick from
//   POST {action:"feature", event_id, days} | {action:"unfeature", event_id} | {action:"status", id, status}
const forbidden = () => NextResponse.json({ error: "Admins only" }, { status: 403 });

export async function GET() {
  if (!(await isAdminRequest())) return forbidden();
  const db = getSupabaseAdmin();
  const [req, ev] = await Promise.all([
    db.from("promo_requests").select("id, event_id, event_text, name, contact, plan, message, status, created_at").order("created_at", { ascending: false }).limit(200),
    db.from("events").select("id, title, date, end_date, location, featured_until").eq("status", "approved"),
  ]);
  if (req.error) return NextResponse.json({ error: req.error.message }, { status: 500 });
  const events = sortByEventDate(((ev.data || []) as { id: number; title: string; date: string; end_date: string | null; location: string; featured_until: string | null }[]).filter((e) => isEventUpcoming(e)));
  return NextResponse.json({ requests: req.data, events });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest())) return forbidden();
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const db = getSupabaseAdmin();
  if (b.action === "feature" || b.action === "unfeature") {
    const id = Number(b.event_id);
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Pick an event" }, { status: 400 });
    let until: string | null = null;
    if (b.action === "feature") {
      const days = Math.min(Math.max(Number(b.days) || 7, 1), 60);
      // Extend from the current end if it's still running.
      const { data } = await db.from("events").select("featured_until").eq("id", id).maybeSingle();
      const from = data?.featured_until && new Date(data.featured_until).getTime() > Date.now() ? new Date(data.featured_until).getTime() : Date.now();
      until = new Date(from + days * 86400000).toISOString();
    }
    const { error } = await db.from("events").update({ featured_until: until }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, featured_until: until });
  }
  if (b.action === "status") {
    const id = Number(b.id);
    const status = ["new", "done", "declined"].includes(String(b.status)) ? String(b.status) : "";
    if (!Number.isInteger(id) || !status) return NextResponse.json({ error: "Bad request" }, { status: 400 });
    const { error } = await db.from("promo_requests").update({ status }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
