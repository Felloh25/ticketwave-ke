import { NextRequest, NextResponse } from "next/server";
import { adminEmail } from "@/lib/admin-auth";
import { findCity } from "@/lib/cities";
import { siteUrl } from "@/lib/ticket-code";
import { weekendDays } from "@/lib/weekend";
import { buildWeeklyEmail } from "@/lib/weekly-email";
import { loadWeeklyEvents, sendWeekly } from "@/lib/weekly-send";

// Admin only.
//   GET  ?city=nairobi  -> this week's email as a web page (preview)
//   POST {city?}        -> send a test copy to the signed-in admin's email
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await adminEmail())) return new Response("Admins only", { status: 403 });
  const city = findCity(request.nextUrl.searchParams.get("city") || "");
  const site = siteUrl();
  const mail = buildWeeklyEmail({ site, days: weekendDays(), all: await loadWeeklyEvents(), city, unsubscribeUrl: `${site}/unsubscribe` });
  return new Response(mail.html.replace("<body", `<body data-subject="${mail.subject.replace(/"/g, "&quot;")}"`), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const me = await adminEmail();
  if (!me) return NextResponse.json({ error: "Admins only" }, { status: 403 });
  let city: string | null = null;
  try {
    const b = await request.json();
    if (typeof b.city === "string") city = findCity(b.city)?.name ?? null;
  } catch {
    // no body: whole-of-Kenya version
  }
  const result = await sendWeekly({ testTo: me, testCity: city });
  return NextResponse.json({ ...result, to: me }, { status: result.ok ? 200 : 500 });
}
