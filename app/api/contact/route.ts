import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clientIp, isBot, rateLimited } from "@/lib/guard";

// Contact form. Saved on the server (not straight from the browser) so it
// can have a spam trap and a limit per visitor.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (isBot(b)) return NextResponse.json({ ok: true });
  if (rateLimited("contact:" + clientIp(request), 5)) {
    return NextResponse.json({ error: "Too many messages — please try again in an hour." }, { status: 429 });
  }
  const name = str(b.name, 100), email = str(b.email, 200).toLowerCase(), subject = str(b.subject, 150), message = str(b.message, 4000);
  if (!name) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (message.length < 5) return NextResponse.json({ error: "Please write your message." }, { status: 400 });

  const { error } = await getSupabaseAdmin().from("contact_messages").insert([{ name, email, subject, message }]);
  if (error) {
    console.error("contact insert failed:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
