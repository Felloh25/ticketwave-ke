import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { findPlan } from "@/lib/featured";
import { normalizePhone, paymentsAvailable } from "@/lib/mpesa";
import { startPayment } from "@/lib/payments";
import { clientIp, rateLimited } from "@/lib/guard";

// POST /api/promote/pay {requestId, phone}
// Sends the M-Pesa prompt for a featured-listing request. The price comes
// from the plan on the server, never from the browser.
export async function POST(request: NextRequest) {
  if (!(await paymentsAvailable())) return NextResponse.json({ error: "M-Pesa payments aren't switched on yet." }, { status: 503 });
  if (rateLimited("promo-pay:" + clientIp(request), 6)) return NextResponse.json({ error: "Too many tries — please wait a bit." }, { status: 429 });
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const requestId = Number(b.requestId);
  const phone = normalizePhone(String(b.phone || ""));
  if (!Number.isInteger(requestId) || requestId <= 0) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (!phone) return NextResponse.json({ error: "Please enter a Safaricom number like 0712 345 678." }, { status: 400 });

  const db = getSupabaseAdmin();
  const { data: req } = await db.from("promo_requests").select("id, plan, status, created_at").eq("id", requestId).maybeSingle();
  const plan = req ? findPlan(req.plan) : undefined;
  if (!req || !plan || req.status !== "new") return NextResponse.json({ error: "This request can't be paid for." }, { status: 400 });
  // Only fresh requests can be paid from the page that made them.
  if (Date.now() - new Date(req.created_at).getTime() > 24 * 3600_000) {
    return NextResponse.json({ error: "This request is old — please send a new one." }, { status: 400 });
  }
  const r = await startPayment({ kind: "promo", refId: req.id, amount: plan.price, phone, reference: `PROMO${req.id}`, description: "Featured" });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 });
  return NextResponse.json({ checkoutId: r.checkoutId, amount: plan.price });
}
