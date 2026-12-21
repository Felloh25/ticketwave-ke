// Server-side only — sends the booking confirmation email via Resend.

import { siteUrl } from "@/lib/ticket-code";

export type TicketEmailData = {
  email: string;
  name: string;
  eventTitle: string;
  eventDate: string;
  eventLocation: string;
  quantity: number;
  total: number;
  ticketType: string;
  ticketCode?: string | null;
};

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildEmailHtml(data: TicketEmailData): string {
  const e = escapeHtml;
  const totalDisplay = data.total === 0 ? "Free" : `KES ${data.total.toLocaleString()}`;
  const code = data.ticketCode && /^[a-f0-9]{16,64}$/i.test(data.ticketCode) ? data.ticketCode : null;
  const qrBlock = code
    ? `
      <div style="text-align:center;margin-bottom:20px;">
        <img src="${siteUrl()}/api/ticket-qr?code=${code}" width="200" height="200" alt="Your ticket QR code"
             style="display:block;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;" />
        <p style="color:#6b7280;font-size:12px;margin:10px 0 2px;">Show this QR code at the entrance</p>
        <p style="color:#fff;font-size:13px;font-family:monospace;letter-spacing:1px;margin:0;">${e(code.slice(0, 4).toUpperCase())}-${e(code.slice(4, 8).toUpperCase())}-${e(code.slice(8, 12).toUpperCase())}</p>
      </div>`
    : "";

  return `
  <div style="background:#0a0a0a;padding:40px 20px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#111;border:1px solid rgba(255,255,255,0.1);border-radius:24px;padding:32px;">
      <div style="margin-bottom:24px;">
        <div style="width:32px;height:32px;background:#4ADE80;border-radius:8px;display:inline-block;text-align:center;line-height:32px;font-weight:bold;color:#000;">TW</div>
        <span style="color:#fff;font-size:18px;font-weight:bold;vertical-align:middle;margin-left:8px;">TicketWave<span style="color:#4ADE80;">KE</span></span>
      </div>

      <div style="text-align:center;margin-bottom:24px;">
        <div style="font-size:13px;letter-spacing:3px;font-weight:800;color:#4ade80;">YOUR TICKET</div>
        <h1 style="color:#fff;font-size:22px;margin:8px 0;">Booking Confirmed!</h1>
        <p style="color:#9ca3af;font-size:14px;">Hi ${e(data.name)}, your spot is reserved.</p>
      </div>
${qrBlock}
      <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:16px;padding:20px;margin-bottom:16px;">
        <table style="width:100%;font-size:13px;color:#d1d5db;">
          <tr><td style="padding:6px 0;color:#6b7280;">Event</td><td style="padding:6px 0;text-align:right;color:#fff;font-weight:600;">${e(data.eventTitle)}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280;">Date</td><td style="padding:6px 0;text-align:right;">${e(data.eventDate)}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280;">Location</td><td style="padding:6px 0;text-align:right;">${e(data.eventLocation)}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280;">Ticket Type</td><td style="padding:6px 0;text-align:right;">${e(data.ticketType)}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280;">Quantity</td><td style="padding:6px 0;text-align:right;">${e(data.quantity)}</td></tr>
          <tr><td style="padding:10px 0 0;color:#6b7280;border-top:1px solid rgba(255,255,255,0.1);">Total</td><td style="padding:10px 0 0;text-align:right;color:#4ADE80;font-weight:bold;border-top:1px solid rgba(255,255,255,0.1);">${e(totalDisplay)}</td></tr>
        </table>
      </div>

      <p style="color:#6b7280;font-size:12px;text-align:center;">
        One QR code covers all ${e(data.quantity)} ticket(s) in this booking. You can also find it under My Tickets on the website.
      </p>
    </div>
  </div>`;
}

/**
 * Sends the confirmation email. Never throws — returns false on failure so a
 * booking isn't lost just because email isn't configured or Resend is down.
 */
export async function sendTicketEmail(data: TicketEmailData): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not set — skipping ticket email.");
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || "TicketWave KE <tickets@ticketwave.co.ke>",
        to: [data.email],
        subject: `Your booking for ${data.eventTitle} is confirmed!`,
        html: buildEmailHtml(data),
      }),
    });

    if (!res.ok) {
      console.error("Resend error:", await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("sendTicketEmail error:", err);
    return false;
  }
}
