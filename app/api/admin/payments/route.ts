import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { mpesaConfigured, mpesaMode } from "@/lib/mpesa";

// GET /api/admin/payments — the latest M-Pesa payments, with what each was for.
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Admins only" }, { status: 403 });
  const db = getSupabaseAdmin();
  const { data: rows, error } = await db.from("payments").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message, setup: true }, { status: 500 });

  const orderIds = (rows || []).filter((r) => r.kind === "order").map((r) => r.ref_id);
  const promoIds = (rows || []).filter((r) => r.kind === "promo").map((r) => r.ref_id);
  const [orders, promos] = await Promise.all([
    orderIds.length ? db.from("orders").select("id, event_title, quantity, name, email").in("id", orderIds) : Promise.resolve({ data: [] }),
    promoIds.length ? db.from("promo_requests").select("id, plan, name, event_id, event_text").in("id", promoIds) : Promise.resolve({ data: [] }),
  ]);
  const o = new Map((orders.data || []).map((x: { id: number }) => [x.id, x]));
  const p = new Map((promos.data || []).map((x: { id: number }) => [x.id, x]));
  const payments = (rows || []).map((r) => ({ ...r, about: r.kind === "order" ? o.get(r.ref_id) || null : p.get(r.ref_id) || null }));
  const paidTotal = payments.filter((r) => r.status === "paid").reduce((n, r) => n + Number(r.amount), 0);
  return NextResponse.json({ payments, paidTotal, enabled: mpesaConfigured(), mode: mpesaMode() });
}
