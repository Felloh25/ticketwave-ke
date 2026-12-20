import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { sniffImage } from "@/lib/poster-reader";

// Admin-only: upload the real poster for an event (multipart: id, image).
export async function POST(request: NextRequest) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Admins only" }, { status: 403 });
  const form = await request.formData();
  const id = Number(form.get("id"));
  const f = form.get("image");
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Bad event" }, { status: 400 });
  if (!(f instanceof File)) return NextResponse.json({ error: "No image" }, { status: 400 });
  if (f.size > 8 * 1024 * 1024) return NextResponse.json({ error: "Max 8 MB" }, { status: 400 });
  const bytes = new Uint8Array(await f.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return NextResponse.json({ error: "Use a JPG, PNG or WEBP image" }, { status: 400 });
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const db = getSupabaseAdmin();
  const path = `posters/${createHash("sha1").update(bytes).digest("hex")}.${ext}`;
  const up = await db.storage.from("event-images").upload(path, bytes, { contentType: mime, upsert: true });
  if (up.error) return NextResponse.json({ error: up.error.message }, { status: 500 });
  const url = db.storage.from("event-images").getPublicUrl(path).data.publicUrl;
  const { error } = await db.from("events").update({ image_url: url }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, image_url: url });
}
