import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { parseTicketCode } from "@/lib/ticket-code";

// POST /api/checkin  { code }
// Admin-only: checks a ticket in at the door. A ticket can only be used once.

async function isAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Read-only here; the proxy refreshes sessions.
        },
      },
    }
  );
  const { data: { user } } = await supabase.auth.getUser();
  return user?.app_metadata?.role === "admin";
}

type OrderRow = {
  id: string;
  name: string;
  event_title: string;
  quantity: number;
  payment_status: string | null;
  ticket_code: string;
  checked_in_at: string | null;
};

export async function POST(request: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ status: "error", message: "Only admins can check tickets in." }, { status: 403 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {}
  const code = parseTicketCode(String(body.code ?? ""));
  if (!code) {
    return NextResponse.json({ status: "not_found", message: "That doesn't look like a TicketWave ticket." });
  }

  const db = getSupabaseAdmin();
  const query = db
    .from("orders")
    .select("id, name, event_title, quantity, payment_status, ticket_code, checked_in_at")
    .limit(2);
  const { data, error } = code.length >= 32
    ? await query.eq("ticket_code", code)
    : await query.like("ticket_code", code + "%");

  if (error) {
    console.error("checkin lookup error:", error);
    return NextResponse.json({ status: "error", message: "Couldn't look up the ticket. Try again." }, { status: 500 });
  }
  const rows = (data || []) as OrderRow[];
  if (rows.length !== 1 || rows[0].payment_status === "failed") {
    return NextResponse.json({ status: "not_found", message: "No valid ticket found for this code." });
  }
  if (rows[0].payment_status === "pending") {
    return NextResponse.json({ status: "not_found", message: "This booking was never paid for, so the ticket isn't valid." });
  }

  const order = rows[0];
  const ticket = { name: order.name, event_title: order.event_title, quantity: order.quantity };

  if (order.checked_in_at) {
    return NextResponse.json({ status: "already_used", ticket, checked_in_at: order.checked_in_at });
  }

  // Only marks it if nobody else scanned it a moment ago.
  const now = new Date().toISOString();
  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({ checked_in_at: now })
    .eq("id", order.id)
    .is("checked_in_at", null)
    .select("id");

  if (updateError) {
    console.error("checkin update error:", updateError);
    return NextResponse.json({ status: "error", message: "Couldn't check in. Try again." }, { status: 500 });
  }
  if (!updated || updated.length === 0) {
    return NextResponse.json({ status: "already_used", ticket, checked_in_at: now });
  }
  return NextResponse.json({ status: "ok", ticket, checked_in_at: now });
}
