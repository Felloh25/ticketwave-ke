// "Plan it with friends": shared links where friends answer I'm in / Maybe / Can't.
import { createHash, randomBytes } from "crypto";

export type { PlanAnswer } from "@/lib/plan-answers";
export { ANSWERS } from "@/lib/plan-answers";

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Short, hard-to-guess code for the link, e.g. "Kp7xQm2a". */
export function newPlanCode(): string {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const isPlanCode = (s: string) => /^[A-Za-z0-9]{8}$/.test(s);

export function hashToken(token: string): string {
  return createHash("sha256").update("tw-plan:" + token).digest("hex");
}

/** Keep names short and plain. */
export function cleanName(v: unknown, max = 30): string {
  return typeof v === "string" ? v.replace(/[<>\n\r\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}

// Tiny in-memory rate limit per visitor (resets when the server restarts)
const hits = new Map<string, { n: number; t: number }>();
export function rateLimited(key: string, max: number, windowMs = 3600_000): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.t > windowMs) {
    hits.set(key, { n: 1, t: now });
    return false;
  }
  h.n += 1;
  return h.n > max;
}
