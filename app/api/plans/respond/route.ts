import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { cleanName, hashToken, isPlanCode, rateLimited, type PlanAnswer } from "@/lib/plans";

// POST /api/plans/respond {code, name, answer, token}
// Adds or changes this person's answer. The token (kept in their browser)
// means each person has one answer they can change, without an account.
export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (rateLimited("reply:" + ip, 60)) return NextResponse.json({ error: "Too many tries — try again later." }, { status: 429 });

  const code = typeof b.code === "string" ? b.code : "";
  const name = cleanName(b.name);
  const answer = b.answer as PlanAnswer;
  const token = typeof b.token === "string" && b.token.length >= 16 ? b.token.slice(0, 100) : "";
  if (!isPlanCode(code)) return NextResponse.json({ error: "Unknown plan" }, { status: 404 });

  // {peek: true}: just read the list (and which answer is mine)
  if (b.peek === true) {
    const th = token ? hashToken(token) : "";
    const { data: all } = await getSupabaseAdmin()
      .from("plan_responses")
      .select("name, answer, token_hash, updated_at")
      .eq("plan_code", code)
      .order("updated_at");
    return NextResponse.json({
      ok: true,
      responses: (all || []).map((r) => ({ name: r.name, answer: r.answer, me: !!th && r.token_hash === th })),
    });
  }

  if (!name) return NextResponse.json({ error: "Add your name so your friends know it's you." }, { status: 400 });
  if (!["in", "maybe", "out"].includes(answer)) return NextResponse.json({ error: "Pick an answer" }, { status: 400 });
  if (!token) return NextResponse.json({ error: "Please refresh the page and try again." }, { status: 400 });

  const db = getSupabaseAdmin();
  const { data: plan } = await db.from("plans").select("code").eq("code", code).maybeSingle();
  if (!plan) return NextResponse.json({ error: "This plan no longer exists." }, { status: 404 });

  const th = hashToken(token);
  const { data: mine } = await db.from("plan_responses").select("id").eq("plan_code", code).eq("token_hash", th).maybeSingle();
  if (mine) {
    await db.from("plan_responses").update({ name, answer, updated_at: new Date().toISOString() }).eq("id", mine.id);
  } else {
    const { count } = await db.from("plan_responses").select("id", { count: "exact", head: true }).eq("plan_code", code);
    if ((count || 0) >= 150) return NextResponse.json({ error: "This plan is full." }, { status: 400 });
    const { error } = await db.from("plan_responses").insert([{ plan_code: code, name, answer, token_hash: th }]);
    if (error) return NextResponse.json({ error: "Couldn't save your answer. Please try again." }, { status: 500 });
  }

  const { data: all } = await db
    .from("plan_responses")
    .select("name, answer, token_hash, updated_at")
    .eq("plan_code", code)
    .order("updated_at");
  return NextResponse.json({
    ok: true,
    responses: (all || []).map((r) => ({ name: r.name, answer: r.answer, me: r.token_hash === th })),
  });
}
