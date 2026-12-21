import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { rateLimited } from "@/lib/plans";
import { CLUB_CATEGORIES, slugify } from "@/lib/clubs";

// POST /api/clubs/suggest — anyone can suggest a club; it waits for an admin.
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(request: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  // Bots fill the hidden field; pretend it worked.
  if (str(b.company, 50)) return NextResponse.json({ ok: true });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (rateLimited("club:" + ip, 5)) return NextResponse.json({ error: "Too many suggestions — try again later." }, { status: 429 });

  const name = str(b.name, 80);
  const category = str(b.category, 40);
  const town = str(b.town, 40);
  if (name.length < 3) return NextResponse.json({ error: "Please add the club's name." }, { status: 400 });
  if (!CLUB_CATEGORIES.some((c) => c.name === category)) return NextResponse.json({ error: "Please pick a type of club." }, { status: 400 });
  if (town.length < 2) return NextResponse.json({ error: "Please add the town." }, { status: 400 });

  let website = str(b.website, 300);
  if (website && !/^https?:\/\//i.test(website)) website = "https://" + website;
  if (website && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(website.replace(/^http:/i, "https:"))) website = "";
  website = website.replace(/^http:/i, "https:");
  const instagram = str(b.instagram, 60).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);

  const db = getSupabaseAdmin();
  const base = slugify(`${name} ${town}`) || "club";
  let slug = base;
  for (let i = 2; i < 30; i++) {
    const { data } = await db.from("clubs").select("id").eq("slug", slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${i}`;
  }

  const { error } = await db.from("clubs").insert([{
    slug,
    name,
    category,
    town,
    area: str(b.area, 80) || null,
    blurb: str(b.blurb, 140) || null,
    description: text(b.description, 1500) || null,
    meets: str(b.meets, 80) || null,
    cost: str(b.cost, 60) || null,
    how_to_join: text(b.how_to_join, 400) || null,
    website: website || null,
    instagram: instagram || null,
    tags: [],
    featured: false,
    status: "pending",
    submitted_by: str(b.contact, 120) || null,
  }]);
  if (error) return NextResponse.json({ error: "Couldn't send it. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
