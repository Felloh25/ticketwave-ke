import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { fetchRecentMatches, toRow } from "@/lib/football-data";

// POST /api/sports/live — called by the Sports page while a match is being
// played. Refreshes scores from football-data.org for the leagues with a
// match on (usually 1–3 requests), at most once every 5 minutes for everyone.

const MIN_GAP_MS = 5 * 60 * 1000;
const LIVE_WINDOW_MS = 150 * 60 * 1000; // a match lasts ~2 hours incl. half-time

export async function POST() {
  const token = process.env.FOOTBALL_DATA_TOKEN;
  if (!token) return NextResponse.json({ refreshed: false, reason: "not configured" });

  const db = getSupabaseAdmin();
  const now = Date.now();

  // Anything kicking off soon or possibly still being played?
  const { data: live } = await db
    .from("sports_matches")
    .select("id, updated_at, competition_code")
    .neq("status", "FINISHED")
    .gte("kickoff_at", new Date(now - LIVE_WINDOW_MS).toISOString())
    .lte("kickoff_at", new Date(now + 10 * 60 * 1000).toISOString());

  if (!live || live.length === 0) return NextResponse.json({ refreshed: false, reason: "no match on" });

  const newest = Math.max(...live.map((m: { updated_at: string }) => new Date(m.updated_at).getTime()));
  if (now - newest < MIN_GAP_MS) {
    return NextResponse.json({ refreshed: false, reason: "fresh", next_in_s: Math.ceil((MIN_GAP_MS - (now - newest)) / 1000) });
  }

  try {
    const nowIso = new Date(now).toISOString();
    const codes = [...new Set(live.map((m: { competition_code: string }) => m.competition_code))];
    const rows = (await fetchRecentMatches(token, codes))
      .map((m) => toRow(m, nowIso))
      .filter((r): r is NonNullable<typeof r> => r !== null);
    if (rows.length) await db.from("sports_matches").upsert(rows, { onConflict: "id" });
    return NextResponse.json({ refreshed: true, matches: rows.length });
  } catch (err) {
    console.error("live sports refresh failed:", err);
    return NextResponse.json({ refreshed: false, reason: "upstream error" }, { status: 502 });
  }
}
