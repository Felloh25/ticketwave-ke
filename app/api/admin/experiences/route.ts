import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { sniffImage } from "@/lib/poster-reader";
import { EXPERIENCE_CATEGORIES, EXPERIENCE_COLUMNS, GOOD_FOR, slugify } from "@/lib/experiences";

// Admin-only: list, add, edit, hide and delete experiences.
//   GET                      -> every experience (hidden ones too)
//   POST  JSON {...}         -> create, or update when "id" is given
//   POST  multipart image=   -> upload a photo, returns { image_url }
//   DELETE ?id=123

const forbidden = () => NextResponse.json({ error: "Admins only" }, { status: 403 });

export async function GET() {
  if (!(await isAdminRequest())) return forbidden();
  const { data, error } = await getSupabaseAdmin()
    .from("experiences")
    .select(EXPERIENCE_COLUMNS + ", status")
    .order("town")
    .order("name");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ experiences: data });
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, max = 12) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [])
    .map((x) => String(x).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, max);

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest())) return forbidden();
  const db = getSupabaseAdmin();

  // Photo upload
  if ((request.headers.get("content-type") || "").includes("multipart/form-data")) {
    const form = await request.formData();
    const f = form.get("image");
    if (!(f instanceof File)) return NextResponse.json({ error: "No image" }, { status: 400 });
    if (f.size > 6 * 1024 * 1024) return NextResponse.json({ error: "Max 6 MB" }, { status: 400 });
    const bytes = new Uint8Array(await f.arrayBuffer());
    const mime = sniffImage(bytes);
    if (!mime) return NextResponse.json({ error: "Use a JPG, PNG or WEBP image" }, { status: 400 });
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const path = `experiences/${createHash("sha1").update(bytes).digest("hex")}.${ext}`;
    const { error } = await db.storage.from("event-images").upload(path, bytes, { contentType: mime, upsert: true });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ image_url: db.storage.from("event-images").getPublicUrl(path).data.publicUrl });
  }

  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const name = str(b.name, 120);
  const town = str(b.town, 60);
  const category = EXPERIENCE_CATEGORIES.some((c) => c.name === b.category) ? String(b.category) : "";
  if (name.length < 2) return NextResponse.json({ error: "Add a name" }, { status: 400 });
  if (!town) return NextResponse.json({ error: "Add the town" }, { status: 400 });
  if (!category) return NextResponse.json({ error: "Pick a category" }, { status: 400 });

  const priceNum = b.price_from === "" || b.price_from === null || b.price_from === undefined ? null : Number(b.price_from);
  const website = str(b.website, 300);
  const imageUrl = str(b.image_url, 500);
  const row = {
    name,
    town,
    category,
    area: str(b.area, 120) || null,
    description: str(b.description, 1200) || null,
    activities: list(b.activities),
    good_for: list(b.good_for).filter((g) => GOOD_FOR.includes(g)),
    price_from: priceNum !== null && Number.isFinite(priceNum) && priceNum >= 0 ? Math.round(priceNum) : null,
    website: /^https?:\/\//i.test(website) ? website : null,
    image_url: /^https?:\/\//i.test(imageUrl) ? imageUrl : null,
    phone: str(b.phone, 40) || null,
    image_credit: str(b.image_credit, 160) || null,
    open_hours: str(b.open_hours, 80) || null,
    featured: b.featured === true,
    status: b.status === "hidden" ? "hidden" : "approved",
    updated_at: new Date().toISOString(),
  };

  const id = Number(b.id);
  if (Number.isInteger(id) && id > 0) {
    const { error } = await db.from("experiences").update(row).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id });
  }

  // New: make a unique slug like "gp-karting-nairobi"
  const baseSlug = slugify(`${name} ${town}`) || "experience";
  let slug = baseSlug;
  for (let n = 2; n < 50; n++) {
    const { data } = await db.from("experiences").select("id").eq("slug", slug).maybeSingle();
    if (!data) break;
    slug = `${baseSlug}-${n}`;
  }
  const { data, error } = await db.from("experiences").insert([{ ...row, slug }]).select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id, slug });
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminRequest())) return forbidden();
  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const { error } = await getSupabaseAdmin().from("experiences").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
