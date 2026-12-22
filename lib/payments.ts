// Server only. One row in `payments` per M-Pesa prompt. When Safaricom
// confirms a payment, the thing it paid for is delivered here:
//   kind "order": the ticket order is marked paid and the ticket is emailed;
//   kind "promo": the event is featured for the plan's days.
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { stkPush, stkQuery, type StkOutcome } from "@/lib/mpesa";
import { sendTicketEmail } from "@/lib/ticket-email";
import { cleanEventDate } from "@/lib/event-display";
import { findPlan } from "@/lib/featured";

export type PaymentKind = "order" | "promo";
export type PaymentRow = {
  id: number;
  kind: PaymentKind;
  ref_id: number;
  amount: number;
  phone: string;
  checkout_request_id: string | null;
  status: "pending" | "paid" | "failed" | "cancelled";
  result_desc: string | null;
  mpesa_receipt: string | null;
  created_at: string;
};

// A prompt is open on the phone for about a minute; after this long with no
// answer we ask Safaricom, and treat a still-unknown one as failed.
const GIVE_UP_MS = 4 * 60_000;

export async function startPayment(opts: {
  kind: PaymentKind;
  refId: number;
  amount: number;
  phone: string;
  reference: string;
  description: string;
}): Promise<{ ok: true; checkoutId: string } | { ok: false; error: string }> {
  const db = getSupabaseAdmin();
  const { data: row, error } = await db
    .from("payments")
    .insert([{ kind: opts.kind, ref_id: opts.refId, amount: Math.round(opts.amount), phone: opts.phone, status: "pending" }])
    .select("id")
    .single();
  if (error || !row) {
    console.error("payment insert failed:", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
  const push = await stkPush({ phone: opts.phone, amount: opts.amount, reference: opts.reference, description: opts.description });
  if (!push.ok) {
    await db.from("payments").update({ status: "failed", result_desc: push.error }).eq("id", row.id);
    return { ok: false, error: push.error };
  }
  await db
    .from("payments")
    .update({ checkout_request_id: push.checkoutRequestId, merchant_request_id: push.merchantRequestId })
    .eq("id", row.id);
  return { ok: true, checkoutId: push.checkoutRequestId };
}

/** Records a final outcome once, and delivers what was paid for. */
export async function finishPayment(
  p: PaymentRow,
  outcome: Exclude<StkOutcome, "pending">,
  detail: { desc?: string; receipt?: string | null; resultCode?: number | null } = {}
): Promise<void> {
  const db = getSupabaseAdmin();
  // Only a still-pending payment can be finished (Safaricom may send twice).
  const { data: changed } = await db
    .from("payments")
    .update({
      status: outcome,
      result_code: detail.resultCode ?? null,
      result_desc: detail.desc?.slice(0, 300) || null,
      mpesa_receipt: detail.receipt || null,
      paid_at: outcome === "paid" ? new Date().toISOString() : null,
    })
    .eq("id", p.id)
    .eq("status", "pending")
    .select("id");
  if (!changed || changed.length === 0) return;

  if (p.kind === "order") {
    if (outcome !== "paid") {
      await db.from("orders").update({ payment_status: "failed" }).eq("id", p.ref_id).eq("payment_status", "pending");
      return;
    }
    const { data: order } = await db
      .from("orders")
      .update({ payment_status: "completed" })
      .eq("id", p.ref_id)
      .select("event_id, event_title, quantity, total, ticket_type, name, email, ticket_code")
      .single();
    if (!order) return;
    const { data: ev } = await db.from("events").select("date, location").eq("id", order.event_id).maybeSingle();
    await sendTicketEmail({
      email: order.email,
      name: order.name,
      eventTitle: order.event_title,
      eventDate: ev ? cleanEventDate(ev.date) : "",
      eventLocation: ev?.location || "",
      quantity: order.quantity,
      total: Number(order.total) || 0,
      ticketType: order.ticket_type || "Regular",
      ticketCode: order.ticket_code ?? null,
    });
    return;
  }

  if (p.kind === "promo" && outcome === "paid") {
    const { data: req } = await db.from("promo_requests").select("id, event_id, plan").eq("id", p.ref_id).maybeSingle();
    const plan = req ? findPlan(req.plan) : undefined;
    if (!req || !plan) return;
    if (req.event_id) {
      // Feature it now, extending any time it already has.
      const { data: ev } = await db.from("events").select("featured_until").eq("id", req.event_id).maybeSingle();
      const from = ev?.featured_until && new Date(ev.featured_until).getTime() > Date.now() ? new Date(ev.featured_until).getTime() : Date.now();
      await db.from("events").update({ featured_until: new Date(from + plan.days * 86_400_000).toISOString() }).eq("id", req.event_id);
      await db.from("promo_requests").update({ status: "done" }).eq("id", req.id);
    }
    // No event picked (they pasted a name/link): it stays "new" for the admin,
    // who sees it's paid on the Payments page.
  }
}

/** Where a payment stands; asks Safaricom when the result is late. */
export async function checkPayment(checkoutId: string): Promise<PaymentRow | null> {
  const db = getSupabaseAdmin();
  const { data } = await db.from("payments").select("*").eq("checkout_request_id", checkoutId).maybeSingle();
  const p = data as PaymentRow | null;
  if (!p || p.status !== "pending") return p;
  const age = Date.now() - new Date(p.created_at).getTime();
  if (age < 20_000) return p; // give the buyer time to enter their PIN
  const q = await stkQuery(checkoutId);
  if (q.outcome !== "pending") {
    await finishPayment(p, q.outcome, { desc: q.desc, resultCode: q.resultCode });
  } else if (age > GIVE_UP_MS) {
    await finishPayment(p, "failed", { desc: "No answer from M-Pesa in time" });
  }
  const { data: again } = await db.from("payments").select("*").eq("id", p.id).single();
  return again as PaymentRow;
}

/** Settles prompts nobody came back for (run from the daily cleanup). */
export async function settleStalePayments(): Promise<number> {
  const db = getSupabaseAdmin();
  const cutoff = new Date(Date.now() - GIVE_UP_MS).toISOString();
  const { data } = await db.from("payments").select("checkout_request_id").eq("status", "pending").lt("created_at", cutoff).limit(50);
  let n = 0;
  for (const r of data || []) {
    if (r.checkout_request_id) {
      await checkPayment(r.checkout_request_id);
      n++;
    }
  }
  // A prompt that never started (no checkout id) is just failed.
  await db.from("payments").update({ status: "failed", result_desc: "Prompt not sent" }).eq("status", "pending").is("checkout_request_id", null).lt("created_at", cutoff);
  return n;
}
