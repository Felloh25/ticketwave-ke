"use client";
import { FiTag } from "react-icons/fi";
import { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { TicketQr, formatTicketCode } from "@/components/TicketQr";

type Order = {
  id: string;
  event_title: string;
  ticket_type: string;
  quantity: number;
  total: number;
  payment_method: string;
  payment_status: string | null;
  mpesa_receipt: string | null;
  ticket_code?: string | null;
  checked_in_at?: string | null;
  created_at: string;
};

export default function MyTicketsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    async function fetchOrders() {
      const { data: userData } = await supabase.auth.getUser();
      const email = userData.user?.email;
      setUserEmail(email ?? null);

      if (!email) {
        setLoading(false);
        return;
      }

      // Orders are matched by email since checkout doesn't require login —
      // this shows anything bought using the same email as this account.
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("email", email)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching orders:", error);
      } else {
        setOrders(data || []);
      }
      setLoading(false);
    }
    fetchOrders();
  }, []);

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function statusBadge(status: string | null) {
    if (status === "failed") {
      return <span className="text-xs bg-rose-500/15 text-rose-400 px-2 py-0.5 rounded-full">Failed</span>;
    }
    if (status === "pending") {
      return <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full">Pending</span>;
    }
    return <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Confirmed</span>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading your tickets...</p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-white px-6 py-16">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">My Tickets</h1>
        <p className="text-gray-500 text-sm mb-10">
          {userEmail ? `Orders linked to ${userEmail}` : "Your ticket history"}
        </p>

        {orders.length === 0 ? (
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-12 text-center">
            <FiTag className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
            <h2 className="text-gray-900 font-semibold text-lg mb-2">No tickets yet</h2>
            <p className="text-gray-500 text-sm mb-6">
              Once you book a ticket using this account&apos;s email, it&apos;ll show up here.
            </p>
            <Link
              href="/events"
              className="inline-block bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
              Browse Events
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {orders.map((order) => (
              <div key={order.id} className="bg-white border border-gray-200 rounded-2xl p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-gray-900 font-semibold text-sm mb-1">{order.event_title}</h3>
                    <p className="text-gray-500 text-xs mb-0.5">
                      {order.ticket_type} × {order.quantity} · via {order.payment_method}
                    </p>
                    <p className="text-xs text-gray-400">{formatDate(order.created_at)}</p>
                    {order.mpesa_receipt && (
                      <p className="text-xs text-gray-400 mt-1">Receipt: {order.mpesa_receipt}</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-red-600 font-bold text-sm mb-1">
                      {order.total === 0 ? "Free" : "KES " + order.total.toLocaleString()}
                    </p>
                    {statusBadge(order.payment_status)}
                  </div>
                </div>
                {order.ticket_code && order.payment_status !== "failed" && order.payment_status !== "pending" && (
                  <div className="mt-4 pt-4 border-t border-gray-200 flex items-center gap-4">
                    <TicketQr code={order.ticket_code} size={120} />
                    <div>
                      <p className="text-gray-900 text-sm font-semibold mb-1">Your entry pass</p>
                      <p className="text-gray-500 text-xs mb-2">
                        Show this QR code at the entrance. It covers all {order.quantity} ticket(s).
                      </p>
                      <p className="font-mono text-xs text-gray-700 tracking-wider mb-2">{formatTicketCode(order.ticket_code)}</p>
                      {order.checked_in_at ? (
                        <span className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">
                          ✓ Used {formatDate(order.checked_in_at)}
                        </span>
                      ) : (
                        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Not used yet</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
