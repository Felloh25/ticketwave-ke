import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { isAdminRequest } from "@/lib/admin-auth";
import { cleanEventDate } from "@/lib/event-display";

// GET /api/ticket/<full ticket code>
// What the ticket page (/t/<code>) shows. Anyone holding the QR can see their
// ticket's status; only a first name is shown, never email or phone.
// Admins also get the full name and can check the ticket in from the page.

export async function GET(_request: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code: raw } = await ctx.params;
  const code = (raw || "").toLowerCase();
  // Full codes only — short typed codes are for the admin scanner.
  if (!/^[a-f0-9]{32,64}$/.test(code)) {
    return NextResponse.json({ found: false }, { status: 404 });
  }

  const db = getSupabaseAdmin();
  const { data: order } = await db
    .from("orders")
    .select("name, event_id, event_title, quantity, payment_status, checked_in_at")
    .eq("ticket_code", code)
    .maybeSingle();

  if (!order) return NextResponse.json({ found: false }, { status: 404 });

  let event: { date: string; location: string } | null = null;
  if (order.event_id) {
    const { data } = await db.from("events").select("date, location").eq("id", order.event_id).maybeSingle();
    if (data) event = { date: cleanEventDate(data.date), location: data.location };
  }

  const admin = await isAdminRequest();
  const fullName = String(order.name || "").trim();
  const firstName = fullName.split(/\s+/)[0] || "Guest";

  const valid = order.payment_status !== "failed" && order.payment_status !== "pending";

  return NextResponse.json(
    {
      found: true,
      valid,
      reason: valid ? null : order.payment_status === "pending" ? "unpaid" : "failed",
      event_id: order.event_id,
      event_title: order.event_title,
      event_date: event?.date ?? null,
      event_location: event?.location ?? null,
      quantity: order.quantity,
      holder: admin ? fullName : firstName,
      checked_in_at: order.checked_in_at,
      is_admin: admin,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
