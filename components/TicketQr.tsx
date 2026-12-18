"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ticketQrText } from "@/lib/ticket-code";

export function TicketQr({ code, size = 160 }: { code: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(ticketQrText(code, window.location.origin), { width: size * 2, margin: 1, color: { dark: "#111827", light: "#ffffff" } })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [code, size]);
  if (!src) return <div style={{ width: size, height: size }} className="bg-gray-100 rounded-xl animate-pulse" />;
  return <img src={src} width={size} height={size} alt="Ticket QR code" className="rounded-xl border border-gray-200 bg-white" />;
}

export function formatTicketCode(code: string): string {
  return code.slice(0, 12).toUpperCase().replace(/(.{4})(?=.)/g, "$1-");
}
