import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { CLUB_CATEGORIES, CLUB_COLUMNS, slugify } from "@/lib/clubs";

// Admin-only: list, add, edit, approve, hide and delete clubs.
//   GET              -> every club (pending and hidden too)
//   POST JSON {...}  -> create, or update when "id" is given
//   DELETE ?id=123

const forbidden = () => NextResponse.json({ error: "Admins only" }, { status: 403 });
const STATUSES = ["approved", "pending", "hidden"];

export async function GET() {
  if (!(await isAdminRequest())) return forbidden();
  const { data, error } = await getSupabaseAdmin()
    .from("clubs")
    .select(CLUB_COLUMNS + ", status, submitted_by, created_at")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ clubs: data });
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, max = 8) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [])
    .map((x) => String(x).trim().slice(0, 30))
    .filter(Boolean)
    .slice(0, max);

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest())) return forbidden();
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const db = getSupabaseAdmin();
  const id = Number(b.id);

  // Quick status change (Approve / Hide) from the list.
  if (Number.isInteger(id) && id > 0 && b.only_status) {
    const status = STATUSES.includes(String(b.status)) ? String(b.status) : "";
    if (!status) return NextResponse.json({ error: "Bad status" }, { status: 400 });
    const { error } = await db.from("clubs").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const name = str(b.name, 100);
  const town = str(b.town, 60);
  const category = CLUB_CATEGORIES.some((c) => c.name === b.category) ? String(b.category) : "";
  if (name.length < 2) return NextResponse.json({ error: "Add a name" }, { status: 400 });
  if (!town) return NextResponse.json({ error: "Add the town" }, { status: 400 });
  if (!category) return NextResponse.json({ error: "Pick a type" }, { status: 400 });
  const website = str(b.website, 300);
  const row = {
    name,
    town,
    category,
    area: str(b.area, 100) || null,
    blurb: str(b.blurb, 160) || null,
    description: str(b.description, 2000) || null,
    meets: str(b.meets, 100) || null,
    cost: str(b.cost, 80) || null,
    how_to_join: str(b.how_to_join, 500) || null,
    website: /^https:\/\//i.test(website) ? website : null,
    instagram: str(b.instagram, 40).replace(/^@/, "").replace(/[^A-Za-z0-9._]/g, "") || null,
    tags: list(b.tags),
    featured: b.featured === true,
    status: STATUSES.includes(String(b.status)) ? String(b.status) : "approved",
    updated_at: new Date().toISOString(),
  };

  if (Number.isInteger(id) && id > 0) {
    const { error } = await db.from("clubs").update(row).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id });
  }
  const base = slugify(`${name} ${town}`) || "club";
  let slug = base;
  for (let n = 2; n < 50; n++) {
    const { data } = await db.from("clubs").select("id").eq("slug", slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${n}`;
  }
  const { data, error } = await db.from("clubs").insert([{ ...row, slug }]).select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id, slug });
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminRequest())) return forbidden();
  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const { error } = await getSupabaseAdmin().from("clubs").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
