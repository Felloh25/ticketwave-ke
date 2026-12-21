import { NextResponse } from "next/server";
import { sendWeekly } from "@/lib/weekly-send";

// Vercel runs this every Thursday morning (see vercel.json) and sends the
// "What's on this weekend" email to everyone on the list.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await sendWeekly();
  if (!result.ok) console.error("Weekly email:", result);
  return NextResponse.json({ ...result, ranAt: new Date().toISOString() }, { status: result.ok ? 200 : 500 });
}
