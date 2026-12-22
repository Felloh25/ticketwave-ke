"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

// Admin: every M-Pesa payment (tickets and featured listings).
type Row = {
  id: number;
  kind: "order" | "promo";
  amount: number;
  phone: string;
  status: string;
  mpesa_receipt: string | null;
  result_desc: string | null;
  created_at: string;
  about: { event_title?: string; quantity?: number; name?: string; email?: string; plan?: string; event_text?: string | null } | null;
};

const badge: Record<string, string> = {
  paid: "bg-red-600 text-white",
  pending: "bg-[#facc15] text-[#000]",
  failed: "bg-gray-200 text-gray-700",
  cancelled: "bg-gray-200 text-gray-700",
};

export default function AdminPaymentsPage() {
  const [data, setData] = useState<{ payments: Row[]; paidTotal: number; enabled: boolean; mode: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/payments", { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.setup ? "The payments table isn't set up yet — run the M-Pesa SQL in Supabase." : j.error || "Couldn't load payments.");
        setData(j);
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="min-h-screen bg-white px-4 sm:px-6 py-10">
      <div className="max-w-5xl mx-auto">
        <Link href="/admin" className="text-sm text-gray-500 hover:text-gray-900">← Back to admin</Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-3 mb-1">M-Pesa payments</h1>
        {data && (
          <p className="text-sm text-gray-500 mb-6">
            {data.enabled ? (data.mode === "production" ? "Live: real money." : "Test mode: no real money moves.") : "Payments are switched off (M-Pesa settings missing in Vercel)."}{" "}
            Received so far: <b className="text-gray-900">KSh {data.paidTotal.toLocaleString()}</b>
          </p>
        )}
        {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
        {data && data.payments.length === 0 && <p className="text-gray-500 text-sm">No payments yet.</p>}
        {data && data.payments.length > 0 && (
          <div className="overflow-x-auto border border-gray-200 rounded-2xl">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">When</th>
                  <th className="px-4 py-3 font-semibold">For</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">M-Pesa code</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id} className="border-t border-gray-200 align-top">
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{new Date(p.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="px-4 py-3 text-gray-900">
                      {p.kind === "order"
                        ? <>{p.about?.quantity} ticket{p.about?.quantity === 1 ? "" : "s"}: {p.about?.event_title}<br /><span className="text-gray-500 text-xs">{p.about?.name} · {p.about?.email}</span></>
                        : <>Featured listing ({p.about?.plan})<br /><span className="text-gray-500 text-xs">{p.about?.name}{p.about?.event_text ? " · " + p.about.event_text : ""}</span></>}
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-900 whitespace-nowrap">KSh {Number(p.amount).toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-600">{p.phone}</td>
                    <td className="px-4 py-3">
                      <span className={"text-xs font-bold px-2 py-1 rounded-full " + (badge[p.status] || "bg-gray-200")}>{p.status}</span>
                      {p.status !== "paid" && p.result_desc && <p className="text-xs text-gray-500 mt-1 max-w-[180px]">{p.result_desc}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-900">{p.mpesa_receipt || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
