import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { settleStalePayments } from "@/lib/payments";
import { mpesaConfigured } from "@/lib/mpesa";

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

function parseEventDateString(dateStr: string): Date | null {
  const match = dateStr.match(/([A-Za-z]{3})\s+(\d{1,2})/);
  if (!match) return null;
  const month = MONTHS[match[1]];
  const day = parseInt(match[2]);
  if (month === undefined || isNaN(day)) return null;
  const now = new Date();
  let year = now.getFullYear();
  const candidate = new Date(year, month, day);
  if (candidate.getTime() < now.getTime() - 1000 * 60 * 60 * 24 * 180) {
    year += 1;
  }
  return new Date(year, month, day);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Service-role client: this job deletes rows, which the public key
    // must not be allowed to do.
    const supabase = getSupabaseAdmin();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: events, error: fetchError } = await supabase
      .from("events")
      .select("*");

    if (fetchError) throw fetchError;

    let movedCount = 0;
    let failedCount = 0;

    for (const event of events || []) {
      const eventDate = parseEventDateString(event.date ?? "");
      if (!eventDate || eventDate >= today) continue;

      const { error: insertError } = await supabase.from("past_events").insert([{
        title: event.title,
        description: event.description,
        date: event.date,
        location: event.location,
        price: event.price,
        tag: event.tag,
        image_url: event.image_url,
      }]);

      // Only delete the event once it's safely copied to the gallery.
      if (insertError) {
        console.error(`Failed to archive event ${event.id}:`, insertError);
        failedCount++;
        continue;
      }

      const { error: deleteError } = await supabase.from("events").delete().eq("id", event.id);
      if (deleteError) {
        console.error(`Archived but failed to delete event ${event.id}:`, deleteError);
        failedCount++;
        continue;
      }

      movedCount++;
    }

    // Delete gallery entries older than 7 days.
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: deletedOld, error: deleteError } = await supabase
      .from("past_events")
      .delete()
      .lt("archived_at", sevenDaysAgo.toISOString())
      .select("id");

    if (deleteError) throw deleteError;

    // M-Pesa prompts nobody came back to: ask Safaricom how they ended.
    let paymentsSettled = 0;
    if (mpesaConfigured()) {
      try {
        paymentsSettled = await settleStalePayments();
      } catch (e) {
        console.error("settling payments failed:", e);
      }
    }

    return NextResponse.json({
      success: true,
      paymentsSettled,
      movedToGallery: movedCount,
      failed: failedCount,
      permanentlyDeleted: deletedOld?.length || 0,
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Cron job error:", error);
    return NextResponse.json({ success: false, error: String(error) }, { status: 500 });
  }
}
