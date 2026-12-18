import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { DupEvent, findDuplicateGroups } from "@/lib/duplicates";

// Admin-only. GET lists groups of duplicate events; POST removes the chosen
// duplicates after moving their bookings, likes and reviews to the copy kept.

async function loadGroups() {
  const db = getSupabaseAdmin();
  const { data: events, error } = await db
    .from("events")
    .select("id, title, date, location, price, tag, image_url, source, ticket_url, description, status, created_at");
  if (error) throw error;

  const { data: orders } = await db.from("orders").select("event_id, quantity").not("event_id", "is", null);
  const bookings = new Map<number, number>();
  (orders || []).forEach((o: { event_id: number; quantity: number }) =>
    bookings.set(o.event_id, (bookings.get(o.event_id) || 0) + (o.quantity || 1))
  );
  const withBookings: DupEvent[] = (events || []).map((e) => ({ ...e, bookings: bookings.get(e.id) || 0 }));
  return findDuplicateGroups(withBookings);
}

export async function GET() {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Admins only" }, { status: 403 });
  try {
    return NextResponse.json({ groups: await loadGroups() }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("duplicates GET error:", err);
    return NextResponse.json({ error: "Couldn't load events." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Admins only" }, { status: 403 });

  let body: { merges?: { keepId: number; removeIds: number[] }[] } = {};
  try {
    body = await request.json();
  } catch {}
  const merges = Array.isArray(body.merges) ? body.merges : [];

  try {
    // Only allow removing events that really are in the same group as the
    // one being kept (checked again here, not trusted from the browser).
    const groups = await loadGroups();
    const db = getSupabaseAdmin();
    let removed = 0;
    const failures: string[] = [];

    for (const m of merges) {
      const group = groups.find((g) => g.events.some((e) => e.id === Number(m.keepId)));
      if (!group) continue;
      const ids = new Set(group.events.map((e) => e.id));
      const keepId = Number(m.keepId);
      const removeIds = (m.removeIds || []).map(Number).filter((id) => ids.has(id) && id !== keepId);
      if (!removeIds.length) continue;

      // Move bookings, then likes/going and reviews, to the copy being kept.
      const { error: ordersErr } = await db.from("orders").update({ event_id: keepId }).in("event_id", removeIds);
      if (ordersErr) {
        failures.push(`bookings for event ${keepId}`);
        continue;
      }
      for (const table of ["event_reactions", "event_reviews"]) {
        const { error } = await db.from(table).update({ event_id: keepId }).in("event_id", removeIds);
        if (error) {
          // e.g. the same visitor liked two copies — just drop the extra ones.
          await db.from(table).delete().in("event_id", removeIds);
        }
      }

      const { error: delErr } = await db.from("events").delete().in("id", removeIds);
      if (delErr) failures.push(`events ${removeIds.join(", ")}`);
      else removed += removeIds.length;
    }

    return NextResponse.json({ removed, failures });
  } catch (err) {
    console.error("duplicates POST error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
