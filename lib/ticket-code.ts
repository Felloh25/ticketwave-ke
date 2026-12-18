// What a TicketWave QR code contains: "TWKE:" + the order's random ticket_code.
export const TICKET_PREFIX = "TWKE:";

export function ticketQrText(code: string): string {
  return TICKET_PREFIX + code;
}

/** Pull the ticket code out of a scanned QR or a typed-in code. */
export function parseTicketCode(raw: string): string | null {
  const text = (raw || "").trim();
  const code = text.toUpperCase().startsWith(TICKET_PREFIX) ? text.slice(TICKET_PREFIX.length) : text;
  // Typed codes from the email look like "A1B2-C3D4-E5F6" (the first 12
  // characters); a scanned QR has the full code.
  const clean = code.replace(/[\s-]/g, "").toLowerCase();
  return /^[a-f0-9]{12,64}$/.test(clean) ? clean : null;
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://ticketwave-ke.vercel.app").replace(/\/$/, "");
}
