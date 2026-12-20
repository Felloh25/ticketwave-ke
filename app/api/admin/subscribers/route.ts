import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Admin: download the active email list as CSV (for an email tool).
export async function GET() {
  if (!(await isAdminRequest())) return new Response("Admins only", { status: 403 });
  const { data, error } = await getSupabaseAdmin()
    .from("newsletter_subscribers")
    .select("email, city, created_at")
    .is("unsubscribed_at", null)
    .order("created_at");
  if (error) return new Response(error.message, { status: 500 });
  const esc = (v: string | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = ["email,town,joined", ...(data || []).map((r) => [esc(r.email), esc(r.city), esc(r.created_at?.slice(0, 10))].join(","))].join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ticketwave-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
