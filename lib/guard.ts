// Small protections for public forms: who is asking, and a per-visitor limit.
import type { NextRequest } from "next/server";
export { rateLimited } from "@/lib/plans";

export function clientIp(request: NextRequest | Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

/** True when a hidden spam-trap field (people never see it) was filled in. */
export function isBot(body: Record<string, unknown>): boolean {
  return ["website", "company"].some((k) => typeof body[k] === "string" && (body[k] as string).trim() !== "");
}
