import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { callbackKey, outcomeOf } from "@/lib/mpesa";
import { finishPayment, type PaymentRow } from "@/lib/payments";

// POST /api/pay/callback?k=<secret>
// Safaricom posts the result of each M-Pesa prompt here. The secret in the
// address (only given to Safaricom) and the matching checkout id + amount
// stop anyone else from marking a payment as paid.
export const dynamic = "force-dynamic";

const ok = () => NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });

function sameKey(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

type Item = { Name: string; Value?: string | number };

export async function POST(request: NextRequest) {
  if (!sameKey(request.nextUrl.searchParams.get("k") || "", callbackKey())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  let body: { Body?: { stkCallback?: { CheckoutRequestID?: string; ResultCode?: number | string; ResultDesc?: string; CallbackMetadata?: { Item?: Item[] } } } };
  try {
    body = await request.json();
  } catch {
    return ok();
  }
  const cb = body.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) return ok();

  const db = getSupabaseAdmin();
  const { data } = await db.from("payments").select("*").eq("checkout_request_id", cb.CheckoutRequestID).maybeSingle();
  const p = data as PaymentRow | null;
  if (!p || p.status !== "pending") return ok();

  const outcome = outcomeOf(cb.ResultCode);
  if (outcome === "pending") return ok();
  const items = cb.CallbackMetadata?.Item || [];
  const get = (n: string) => items.find((i) => i.Name === n)?.Value;

  if (outcome === "paid") {
    const amount = Number(get("Amount"));
    if (!Number.isFinite(amount) || Math.round(amount) !== Math.round(p.amount)) {
      console.error("M-Pesa amount mismatch", { payment: p.id, expected: p.amount, got: amount });
      await finishPayment(p, "failed", { desc: `Amount mismatch: got ${amount}`, resultCode: Number(cb.ResultCode) });
      return ok();
    }
  }
  await finishPayment(p, outcome, {
    desc: cb.ResultDesc,
    receipt: outcome === "paid" ? String(get("MpesaReceiptNumber") || "") : null,
    resultCode: Number(cb.ResultCode),
  });
  return ok();
}
