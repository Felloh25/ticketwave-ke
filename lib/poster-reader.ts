// Reads an event flyer image with Gemini (vision) and returns the details
// printed on it. Server-side only (uses GOOGLE_API_KEY).

export type PosterFields = {
  is_event_poster: boolean;
  title: string;
  date: string | null; // YYYY-MM-DD
  time: string | null; // e.g. "7:00 PM"
  venue: string;
  town: string;
  price: number | null; // KES; 0 = free; null = not shown
  category: string;
  description: string;
  link: string | null;
  in_kenya: boolean | null;
};

export const SUBMIT_CATEGORIES = ["Music", "Tech", "Food", "Sports", "Art", "Comedy", "Networking", "Family", "Education", "Travel", "Movies"];

/** What kind of image this is, from its first bytes (labels can lie). */
export function sniffImage(buf: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (
    buf.length > 12 &&
    String.fromCharCode(...buf.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...buf.slice(8, 12)) === "WEBP"
  ) return "image/webp";
  return null;
}

export async function readPoster(image: Uint8Array, mime: string): Promise<PosterFields> {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new Error("not_configured");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });

  const prompt = `You are reading an event flyer/poster image for a Kenyan events website. Today is ${today}.
Return ONE JSON object with exactly these keys:
- is_event_poster: true only if the image advertises a specific event (concert, party, match, show, workshop...)
- title: the event name as printed
- date: the event date as YYYY-MM-DD. If the year isn't printed, use the next occurrence on or after today. null if no date is printed.
- time: start time like "7:00 PM", or null
- venue: the venue as printed (e.g. "Uhuru Gardens"), "" if none
- town: the town/city (e.g. "Nairobi"), "" if not printed
- price: the lowest ticket price in KES as a number, 0 if it says free entry, null if no price is printed
- category: one of ${SUBMIT_CATEGORIES.join(", ")}
- description: one short sentence describing the event using only what the poster says (performers, theme)
- link: a website / ticket link printed on the poster, or null
- in_kenya: true if the venue/town is in Kenya, false if clearly elsewhere, null if unclear
Only use what is visible on the poster. Do not guess performers, venues or dates that are not printed.`;

  const body = {
    contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: Buffer.from(image).toString("base64") } }] }],
    generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
  };

  let lastError = "";
  for (const model of ["gemini-2.5-flash", "gemini-2.5-flash-lite"]) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
      }
    );
    if (!res.ok) {
      lastError = `${model} ${res.status}`;
      continue; // quota or model unavailable: try the next one
    }
    const json = await res.json();
    const text: string = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
    try {
      const raw = JSON.parse(text.replace(/^```(?:json)?/, "").replace(/```$/, "").trim());
      return normalise(raw);
    } catch {
      lastError = `${model} unreadable reply`;
    }
  }
  throw new Error(lastError || "ai_failed");
}

function normalise(raw: Record<string, unknown>): PosterFields {
  const str = (v: unknown, max = 200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const date = typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : null;
  const price = typeof raw.price === "number" && raw.price >= 0 && raw.price < 1_000_000 ? Math.round(raw.price) : null;
  const category = SUBMIT_CATEGORIES.includes(String(raw.category)) ? String(raw.category) : "Music";
  const link = typeof raw.link === "string" && /^https?:\/\//i.test(raw.link.trim()) ? raw.link.trim().slice(0, 500) : null;
  return {
    is_event_poster: raw.is_event_poster === true,
    title: str(raw.title, 150),
    date,
    time: str(raw.time, 20) || null,
    venue: str(raw.venue, 120),
    town: str(raw.town, 60),
    price,
    category,
    description: str(raw.description, 400),
    link,
    in_kenya: typeof raw.in_kenya === "boolean" ? raw.in_kenya : null,
  };
}
