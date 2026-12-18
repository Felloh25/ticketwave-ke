// A TicketWave QR code holds a link to the ticket's page: <site>/t/<ticket_code>.
// Any phone camera can open it. Older tickets held "TWKE:<code>", which is
// still accepted at check-in.
export const TICKET_PREFIX = "TWKE:";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://ticketwave-ke.vercel.app").replace(/\/$/, "");
}

export function ticketUrl(code: string, origin?: string): string {
  return (origin || siteUrl()).replace(/\/$/, "") + "/t/" + code;
}

/** What goes inside the QR code. */
export function ticketQrText(code: string, origin?: string): string {
  return ticketUrl(code, origin);
}

/** Pull the ticket code out of a scanned QR (link or old TWKE: text) or a typed-in code. */
export function parseTicketCode(raw: string): string | null {
  let text = (raw || "").trim();
  const linkMatch = text.match(/\/t\/([a-zA-Z0-9-]+)\/?(?:[?#].*)?$/);
  if (linkMatch) text = linkMatch[1];
  else if (text.toUpperCase().startsWith(TICKET_PREFIX)) text = text.slice(TICKET_PREFIX.length);
  // Typed codes from the email look like "A1B2-C3D4-E5F6" (the first 12
  // characters); a scanned QR has the full code.
  const clean = text.replace(/[\s-]/g, "").toLowerCase();
  return /^[a-f0-9]{12,64}$/.test(clean) ? clean : null;
}
