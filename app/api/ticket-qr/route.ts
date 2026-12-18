import { NextRequest } from "next/server";
import QRCode from "qrcode";
import { ticketQrText } from "@/lib/ticket-code";

// GET /api/ticket-qr?code=<ticket code>
// Draws the ticket's QR code as a PNG, so it can be shown in emails
// (email apps block images built in the browser). The QR only contains the
// random ticket code — no names or emails.

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code") || "";
  if (!/^[a-f0-9]{16,64}$/i.test(code)) {
    return new Response("Invalid ticket code", { status: 400 });
  }
  const png = await QRCode.toBuffer(ticketQrText(code), {
    width: 360,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#111827", light: "#ffffff" },
  });
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

