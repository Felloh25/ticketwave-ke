import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { checkPayment } from "@/lib/payments";
import { clientIp, rateLimited } from "@/lib/guard";

// GET /api/pay/status?id=<checkout id>
// The page asks this every few seconds after the prompt is sent. The checkout
// id is long and random, so only the buyer's page knows it.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const id = (request.nextUrl.searchParams.get("id") || "").slice(0, 80);
  if (!/^[\w-]{10,80}$/.test(id)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (rateLimited("pay-status:" + clientIp(request), 200)) return NextResponse.json({ error: "Too many checks" }, { status: 429 });

  const p = await checkPayment(id);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let ticketCode: string | null = null;
  if (p.status === "paid" && p.kind === "order") {
    const { data } = await getSupabaseAdmin().from("orders").select("ticket_code").eq("id", p.ref_id).maybeSingle();
    ticketCode = data?.ticket_code ?? null;
  }
  return NextResponse.json({
    status: p.status,
    receipt: p.status === "paid" ? p.mpesa_receipt : null,
    message: p.status === "cancelled" ? "You cancelled the M-Pesa prompt." : p.status === "failed" ? p.result_desc || "The payment didn't go through." : null,
    ticketCode,
  });
}
