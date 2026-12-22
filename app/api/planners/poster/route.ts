import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { sniffImage } from "@/lib/poster-reader";
import { clientIp, rateLimited } from "@/lib/guard";

// POST /api/planners/poster (multipart: poster=<image>)
// Saves a planner's event poster on the server: real images only, 6 MB max,
// a few an hour. The browser can't write to storage directly.
const MAX_BYTES = 6 * 1024 * 1024;

export async function POST(request: NextRequest) {
  if (rateLimited("planner-poster:" + clientIp(request), 10)) {
    return NextResponse.json({ error: "Too many uploads — please try again in an hour." }, { status: 429 });
  }
  let file: File | null = null;
  try {
    const f = (await request.formData()).get("poster");
    file = f instanceof File ? f : null;
  } catch {}
  if (!file) return NextResponse.json({ error: "Please choose a poster image." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That image is too big (max 6 MB)." }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return NextResponse.json({ error: "Please upload a JPG, PNG or WEBP image." }, { status: 400 });

  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const path = `planners/${createHash("sha1").update(bytes).digest("hex")}.${ext}`;
  const db = getSupabaseAdmin();
  const { error } = await db.storage.from("event-images").upload(path, bytes, { contentType: mime, upsert: true });
  if (error) {
    console.error("planner poster upload failed:", error);
    return NextResponse.json({ error: "We couldn't save that image. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ image_url: db.storage.from("event-images").getPublicUrl(path).data.publicUrl });
}
