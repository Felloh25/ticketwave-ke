import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// GET /api/event-stats?ids=1,2,3
// Returns how many people have reserved each event, as
// { "1": 12, "2": 0, ... }. Only totals are returned — never names or emails.

export async function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get("ids") || "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 200);

  const reserved: Record<string, number> = {};
  ids.forEach((id) => (reserved[id] = 0));
  if (ids.length === 0) return NextResponse.json({ reserved });

  try {
    const { data, error } = await getSupabaseAdmin()
      .from("orders")
      .select("event_id, quantity")
      .in("event_id", ids)
      .neq("payment_status", "failed");

    if (error) throw error;
    (data || []).forEach((o: { event_id: number; quantity: number | null }) => {
      reserved[o.event_id] = (reserved[o.event_id] || 0) + (Number(o.quantity) || 1);
    });
  } catch (err) {
    // Most likely the SQL migration hasn't been run yet — show zeros rather
    // than breaking the page.
    console.error("event-stats error:", err);
  }

  return NextResponse.json(
    { reserved },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
  );
}
