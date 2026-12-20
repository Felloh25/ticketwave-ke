import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { readPoster, sniffImage } from "@/lib/poster-reader";

// POST /api/submit/read-poster  (multipart: poster=<image>)
// Saves the flyer to storage and returns what the AI could read from it, for
// the person to check before submitting. Nothing is published here.

const MAX_BYTES = 6 * 1024 * 1024;

// Light per-visitor limit so the free AI quota isn't drained (best effort).
const recent = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  list.push(now);
  recent.set(ip, list);
  return list.length > 15;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (tooMany(ip)) {
    return NextResponse.json({ error: "You've uploaded a lot of posters. Please try again in a little while." }, { status: 429 });
  }

  let file: File | null = null;
  try {
    const form = await request.formData();
    const f = form.get("poster");
    file = f instanceof File ? f : null;
  } catch {}
  if (!file) return NextResponse.json({ error: "Please choose a poster image." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That image is too big (max 6 MB)." }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return NextResponse.json({ error: "Please upload a JPG, PNG or WEBP image." }, { status: 400 });

  // Save the poster (same image → same file, so re-uploads don't pile up).
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const path = `submissions/${createHash("sha1").update(bytes).digest("hex")}.${ext}`;
  const db = getSupabaseAdmin();
  const { error: upErr } = await db.storage.from("event-images").upload(path, bytes, { contentType: mime, upsert: true });
  if (upErr) {
    console.error("poster upload failed:", upErr);
    return NextResponse.json({ error: "We couldn't save that image. Please try again." }, { status: 500 });
  }
  const imageUrl = db.storage.from("event-images").getPublicUrl(path).data.publicUrl;

  try {
    const fields = await readPoster(bytes, mime);
    return NextResponse.json({ image_url: imageUrl, fields });
  } catch (err) {
    console.error("poster read failed:", err);
    // The person can still fill the details in by hand.
    return NextResponse.json({ image_url: imageUrl, fields: null, note: "We couldn't read the poster automatically — please fill in the details." });
  }
}
