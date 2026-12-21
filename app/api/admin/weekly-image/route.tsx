import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabasePublic } from "@/lib/supabase-public";
import { findCity, inCity } from "@/lib/cities";
import { sortByEventDate } from "@/lib/event-dates";
import { cleanEventDate } from "@/lib/event-display";
import { eventWeekendDay, weekendDays, weekendRangeLabel } from "@/lib/weekend";

// Admin: ready-to-post images of this weekend's events for Instagram/TikTok.
//   ?format=post  -> 1080x1350 (Instagram/Facebook feed, 4:5)
//   ?format=story -> 1080x1920 (Instagram/TikTok/WhatsApp Status)
//   &city=nairobi -> only one town
export const dynamic = "force-dynamic";

type Row = { id: number; title: string; date: string; end_date: string | null; location: string; image_url: string | null; source: string | null };
type Picked = Row & { poster: string | null; day: string; time: string; place: string };

const GREEN = "#4ade80";
const BG = "#0a0a0a";

/** Poster as a data URL (only JPEG/PNG, which the image renderer can draw). */
async function posterData(url: string | null): Promise<string | null> {
  if (!url || !/^https?:\/\//.test(url) || /googleusercontent\.com\/a\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length < 8000 || buf.length > 6_000_000) return null;
    const jpg = buf[0] === 0xff && buf[1] === 0xd8;
    const png = buf[0] === 0x89 && buf[1] === 0x50;
    if (!jpg && !png) return null;
    return `data:image/${jpg ? "jpeg" : "png"};base64,${Buffer.from(buf).toString("base64")}`;
  } catch {
    return null;
  }
}

/** "Fri 25 – Sun 27 Dec" (or "Fri 30 Jan – Sun 1 Feb"). */
function compactRange(keys: string[]): string {
  if (!keys.length) return "";
  const d = (k: string) => new Date(k + "T00:00:00Z");
  const wd = (k: string) => d(k).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short" });
  const mon = (k: string) => d(k).toLocaleDateString("en-GB", { timeZone: "UTC", month: "short" });
  const a = keys[0], b = keys[keys.length - 1];
  if (a === b) return `${wd(a)} ${d(a).getUTCDate()} ${mon(a)}`;
  return mon(a) === mon(b)
    ? `${wd(a)} ${d(a).getUTCDate()} – ${wd(b)} ${d(b).getUTCDate()} ${mon(b)}`
    : `${wd(a)} ${d(a).getUTCDate()} ${mon(a)} – ${wd(b)} ${d(b).getUTCDate()} ${mon(b)}`;
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

function shortPlace(location: string): string {
  const parts = location.split(",").map((p) => p.trim()).filter(Boolean);
  return cut(parts.slice(0, 2).join(", "), 34);
}

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest())) return new Response("Admins only", { status: 403 });
  const format = request.nextUrl.searchParams.get("format") === "story" ? "story" : "post";
  const city = findCity(request.nextUrl.searchParams.get("city") || "");
  const days = weekendDays();

  const { data } = await getSupabasePublic()
    .from("events")
    .select("id, title, date, end_date, location, image_url, source")
    .eq("status", "approved");
  const events = sortByEventDate(
    ((data || []) as Row[]).filter((e) => eventWeekendDay(e.date, days, e.end_date) && (!city || inCity(e.location, city)))
  );

  // Up to 6 events with a usable poster, spread over the weekend's days
  const picked: Picked[] = [];
  for (const e of events) {
    if (picked.length >= 6) break;
    const poster = await posterData(e.image_url);
    if (!poster) continue;
    const day = eventWeekendDay(e.date, days, e.end_date);
    picked.push({ ...e, poster, day: day ? day.label.split(" ")[0].slice(0, 3) + " " + day.label.split(" ").slice(1).join(" ") : "", time: cleanEventDate(e.date).split(" - ")[1] || "", place: shortPlace(e.location) });
  }

  const range = compactRange(days.map((d) => d.key)) || weekendRangeLabel(days);
  const where = city ? city.name : "Kenya";
  const more = Math.max(0, events.length - picked.length);
  const W = 1080;
  const H = format === "story" ? 1920 : 1350;

  const header = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: format === "story" ? 40 : 26 }}>
        <svg width="64" height="64" viewBox="4 4 56 56">
          <rect x="4" y="4" width="56" height="56" rx="16" fill={GREEN} />
          <path d="M14 22q4 22 9 22t9-16q4 16 9 16t9-22" fill="none" stroke={BG} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ display: "flex", fontSize: 36, fontWeight: 800, color: "#fff" }}>
          TicketWave<span style={{ color: GREEN }}>KE</span>
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 30, letterSpacing: 6, color: GREEN, fontWeight: 800 }}>THIS WEEKEND IN {where.toUpperCase()}</div>
      <div style={{ display: "flex", fontSize: format === "story" ? 84 : 72, fontWeight: 800, color: "#fff", lineHeight: 1.05, marginTop: 6 }}>{range}</div>
    </div>
  );

  const footer = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "2px solid #262626", paddingTop: 26, marginTop: "auto" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 30, color: "#fff", fontWeight: 800 }}>
          {more > 0 ? `+ ${more} more event${more === 1 ? "" : "s"}` : "Plan your weekend"}
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#a3a3a3", marginTop: 4 }}>ticketwave.co.ke/this-weekend</div>
      </div>
      <div style={{ display: "flex", background: GREEN, color: BG, fontSize: 28, fontWeight: 800, padding: "16px 28px", borderRadius: 999 }}>
        {format === "story" ? "Link in bio" : "Save this post"}
      </div>
    </div>
  );

  const empty = (
    <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", color: "#a3a3a3", fontSize: 40 }}>
      No events with posters yet for this weekend
    </div>
  );

  const grid = (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignContent: "flex-start", marginTop: 30 }}>
      {picked.map((e) => (
        <div key={e.id} style={{ display: "flex", flexDirection: "column", width: 482, height: 272, background: "#161616", borderRadius: 24, overflow: "hidden", border: "2px solid #262626" }}>
          <div style={{ display: "flex", position: "relative", width: 482, height: 164 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.poster!} width={482} height={164} style={{ objectFit: "cover", width: 482, height: 164 }} alt="" />
            <div style={{ display: "flex", position: "absolute", top: 12, left: 12, background: GREEN, color: BG, fontSize: 22, fontWeight: 800, padding: "6px 14px", borderRadius: 999 }}>
              {e.day}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", padding: "12px 18px" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 800, color: "#fff", lineHeight: 1.15 }}>{cut(e.title, 28)}</div>
            <div style={{ display: "flex", fontSize: 21, color: "#a3a3a3", marginTop: 8 }}>{cut([e.time, e.place].filter(Boolean).join(" · "), 40)}</div>
          </div>
        </div>
      ))}
    </div>
  );

  const list = (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, marginTop: 48 }}>
      {picked.map((e) => (
        <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 26, background: "#161616", borderRadius: 26, border: "2px solid #262626", padding: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={e.poster!} width={168} height={168} style={{ objectFit: "cover", width: 168, height: 168, borderRadius: 18 }} alt="" />
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 24, fontWeight: 800, color: GREEN, letterSpacing: 2 }}>{(e.day + (e.time ? " · " + e.time : "")).toUpperCase()}</div>
            <div style={{ display: "flex", fontSize: 36, fontWeight: 800, color: "#fff", lineHeight: 1.12, marginTop: 6 }}>{cut(e.title, 36)}</div>
            <div style={{ display: "flex", fontSize: 25, color: "#a3a3a3", marginTop: 8 }}>{e.place}</div>
          </div>
        </div>
      ))}
    </div>
  );

  const [regular, bold] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Inter-Regular.woff")),
    readFile(join(process.cwd(), "assets/fonts/Inter-ExtraBold.woff")),
  ]);
  const image = new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: W, height: H, background: BG, padding: format === "story" ? "90px 64px 80px" : "60px 48px 48px", fontFamily: "Inter" }}>
        {header}
        {picked.length === 0 ? empty : format === "story" ? list : grid}
        {footer}
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: bold, weight: 800, style: "normal" },
      ],
    }
  );
  const name = `ticketwave-weekend-${days[0]?.key || "now"}${city ? "-" + city.slug : ""}-${format}.png`;
  image.headers.set("Content-Disposition", `inline; filename="${name}"`);
  image.headers.set("Cache-Control", "no-store");
  return image;
}
