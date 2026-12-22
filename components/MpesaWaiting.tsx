"use client";
import { useEffect, useRef, useState } from "react";
import { FiCheckCircle, FiSmartphone, FiXCircle } from "react-icons/fi";

// Shown after the M-Pesa prompt is sent: asks the server every few seconds
// until Safaricom says the payment went through (or didn't).
export type PayResult = { status: "paid" | "failed" | "cancelled"; receipt?: string | null; ticketCode?: string | null; message?: string | null };

export function MpesaWaiting({
  checkoutId,
  amount,
  phone,
  onDone,
  onRetry,
}: {
  checkoutId: string;
  amount: number;
  phone: string;
  onDone: (r: PayResult) => void;
  onRetry: () => void;
}) {
  const [result, setResult] = useState<PayResult | null>(null);
  const [slow, setSlow] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      tries++;
      if (tries === 20) setSlow(true);
      try {
        const res = await fetch(`/api/pay/status?id=${encodeURIComponent(checkoutId)}`, { cache: "no-store" });
        const j = await res.json().catch(() => ({}));
        if (j.status && j.status !== "pending" && !done.current) {
          done.current = true;
          setResult(j);
          onDone(j);
          return;
        }
      } catch {}
      if (tries < 80) timer = setTimeout(tick, 3000);
    }
    timer = setTimeout(tick, 4000);
    return () => clearTimeout(timer);
  }, [checkoutId, onDone]);

  if (result && result.status !== "paid") {
    return (
      <div className="text-center py-6">
        <FiXCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" aria-hidden="true" />
        <p className="text-gray-900 font-bold mb-1">{result.status === "cancelled" ? "Payment cancelled" : "Payment didn't go through"}</p>
        <p className="text-gray-500 text-sm mb-5">{result.message || "No money was taken."}</p>
        <button onClick={onRetry} className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold">Try again</button>
      </div>
    );
  }
  if (result?.status === "paid") {
    return (
      <div className="text-center py-6">
        <FiCheckCircle className="w-12 h-12 mx-auto mb-3 text-red-600" aria-hidden="true" />
        <p className="text-gray-900 font-bold">Paid{result.receipt ? ` · ${result.receipt}` : ""}</p>
      </div>
    );
  }
  return (
    <div className="text-center py-6" role="status" aria-live="polite">
      <FiSmartphone className="w-12 h-12 mx-auto mb-3 text-red-600 animate-pulse" aria-hidden="true" />
      <p className="text-gray-900 font-bold mb-1">Check your phone</p>
      <p className="text-gray-600 text-sm">
        An M-Pesa prompt for <b className="text-gray-900">KSh {amount.toLocaleString()}</b> was sent to {phone}. Enter your M-Pesa PIN to pay.
      </p>
      <p className="text-gray-500 text-xs mt-4">
        {slow ? "Still waiting for M-Pesa… if you've paid, this page will update on its own." : "Waiting for confirmation…"}
      </p>
    </div>
  );
}
