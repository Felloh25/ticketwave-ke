"use client";
import { FiCalendar, FiMapPin } from "react-icons/fi";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { TicketQr, formatTicketCode } from "@/components/TicketQr";

type Ticket = {
  found: true;
  valid: boolean;
  reason: "unpaid" | "failed" | null;
  event_id: number | null;
  event_title: string;
  event_date: string | null;
  event_location: string | null;
  quantity: number;
  holder: string;
  checked_in_at: string | null;
  is_admin: boolean;
};

function when(iso: string) {
  return new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function TicketPage() {
  const params = useParams();
  const code = String(params.code || "").toLowerCase();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/ticket/" + encodeURIComponent(code), { cache: "no-store" });
        const json = res.ok ? await res.json() : null;
        if (cancelled) return;
        if (json) {
          setTicket(json);
          setState("ready");
        } else {
          setState("missing");
        }
      } catch {
        if (!cancelled) setState("missing");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  async function checkIn() {
    setChecking(true);
    setMessage(null);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json();
      if (json.status === "ok") {
        navigator.vibrate?.(120);
        setTicket((t) => (t ? { ...t, checked_in_at: json.checked_in_at } : t));
        setMessage("✓ Checked in — let them in.");
      } else if (json.status === "already_used") {
        navigator.vibrate?.([80, 60, 80]);
        setTicket((t) => (t ? { ...t, checked_in_at: json.checked_in_at } : t));
      } else {
        setMessage(json.message || "Couldn't check in.");
      }
    } catch {
      setMessage("No connection. Try again.");
    }
    setChecking(false);
  }

  if (state === "loading") {
    return (
      <main className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
      </main>
    );
  }

  if (state === "missing" || !ticket) {
    return (
      <main className="min-h-screen bg-white flex items-center justify-center px-6">
        <div className="max-w-sm w-full text-center bg-rose-600 text-[#fff] rounded-3xl p-8">
          <p className="text-4xl mb-3">✗</p>
          <h1 className="text-xl font-bold mb-2">Ticket not found</h1>
          <p className="text-sm opacity-90">This QR code isn&apos;t a valid TicketWave KE ticket.</p>
        </div>
      </main>
    );
  }

  const used = Boolean(ticket.checked_in_at);
  const banner = !ticket.valid
    ? { cls: "bg-rose-600 text-[#fff]", icon: "✗", title: ticket.reason === "unpaid" ? "Not paid — not valid" : "Not valid" }
    : used
    ? { cls: "bg-yellow-400 text-black", icon: "!", title: "Already used" }
    : { cls: "bg-green-600 text-[#fff]", icon: "✓", title: "Valid ticket" };

  return (
    <main className="min-h-screen bg-white px-6 py-10">
      <div className="max-w-sm mx-auto">
        <div className={"rounded-3xl p-6 text-center mb-5 " + banner.cls}>
          <p className="text-4xl leading-none mb-2">{banner.icon}</p>
          <h1 className="text-2xl font-bold">{banner.title}</h1>
          {used && ticket.valid && <p className="text-sm mt-1">Checked in {when(ticket.checked_in_at!)}</p>}
        </div>

        <div className="border border-gray-200 rounded-3xl p-6 mb-5">
          <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Event</p>
          <h2 className="text-lg font-bold text-gray-900 mb-3 leading-snug">{ticket.event_title}</h2>
          {ticket.event_date && <p className="text-sm text-gray-600 mb-1"><FiCalendar className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />{ticket.event_date}</p>}
          {ticket.event_location && <p className="text-sm text-gray-600 mb-3"><FiMapPin className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />{ticket.event_location}</p>}
          <div className="flex justify-between pt-3 border-t border-gray-200 text-sm">
            <span className="text-gray-500">Name</span>
            <span className="text-gray-900 font-medium">{ticket.holder}</span>
          </div>
          <div className="flex justify-between pt-2 text-sm">
            <span className="text-gray-500">Tickets</span>
            <span className="text-gray-900 font-medium">{ticket.quantity}</span>
          </div>
          <div className="flex justify-between pt-2 text-sm">
            <span className="text-gray-500">Code</span>
            <span className="text-gray-900 font-mono">{formatTicketCode(code)}</span>
          </div>
        </div>

        {ticket.is_admin ? (
          <div className="mb-5">
            {ticket.valid && !used && (
              <button
                onClick={checkIn}
                disabled={checking}
                className="w-full bg-red-600 text-white py-4 rounded-full font-bold text-lg hover:bg-red-700 transition disabled:opacity-60">
                {checking ? "Checking in…" : "Check in now"}
              </button>
            )}
            {message && <p className="text-center text-sm font-semibold text-gray-900 mt-3">{message}</p>}
            <Link href="/admin/checkin" className="block text-center text-sm text-gray-500 mt-4 hover:text-gray-900">
              Open the scanner instead →
            </Link>
          </div>
        ) : (
          ticket.valid && !used && (
            <div className="flex flex-col items-center text-center mb-5">
              <TicketQr code={code} size={180} />
              <p className="text-sm text-gray-600 mt-3">Show this at the entrance. Staff will scan it to let you in.</p>
              <p className="text-xs text-gray-400 mt-2">Keep this link private — it works like a paper ticket.</p>
            </div>
          )
        )}

        {ticket.event_id && (
          <Link href={"/events/" + ticket.event_id} className="block text-center text-sm text-red-600 font-semibold hover:underline">
            View event details
          </Link>
        )}
      </div>
    </main>
  );
}
