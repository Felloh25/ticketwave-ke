"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { findPlan } from "@/lib/featured";

type Req = { id: number; event_id: number | null; event_text: string | null; name: string; contact: string; plan: string; message: string | null; status: string; created_at: string };
type Ev = { id: number; title: string; date: string; location: string; featured_until: string | null };

const featuredNow = (e: Ev) => !!e.featured_until && new Date(e.featured_until).getTime() > Date.now();
const until = (iso: string) => new Date(iso).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" });

export default function AdminPromotionsPage() {
  const [requests, setRequests] = useState<Req[] | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pick, setPick] = useState("");
  const [days, setDays] = useState(7);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/promotions", { cache: "no-store" });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(json.error || "Couldn't load.");
        else { setRequests(json.requests); setEvents(json.events); }
      } catch {
        if (!cancelled) setError("No connection.");
      }
    })();
    return () => { cancelled = true; };
  }, [reload]);

  async function post(body: object, ok: string) {
    setMsg(null);
    const res = await fetch("/api/admin/promotions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(json.error || "Couldn't save"); return; }
    setMsg(ok);
    setReload((r) => r + 1);
  }

  const featured = events.filter(featuredNow);
  const title = (id: number | null) => events.find((e) => e.id === id)?.title;
  const open = (requests || []).filter((r) => r.status === "new");
  const btn = "text-xs font-bold rounded-full px-3 py-1.5";

  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-gray-200 px-6 py-5">
        <Link href="/admin" className="text-xs text-gray-500 hover:text-gray-900">← Admin</Link>
        <h1 className="text-gray-900 font-bold text-xl">Featured listings</h1>
        <p className="text-gray-500 text-xs">Requests from /promote. Feature an event once the organiser has paid.</p>
      </div>
      <div className="max-w-5xl mx-auto px-6 py-6 space-y-10">
        {msg && <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl p-3">{msg}</p>}
        {error && <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">{error}</p>}

        <section>
          <h2 className="text-gray-900 font-bold mb-3">New requests ({open.length})</h2>
          {!requests && !error && <p className="text-gray-500 text-sm">Loading…</p>}
          {requests && open.length === 0 && <p className="text-gray-500 text-sm">No new requests.</p>}
          <div className="flex flex-col gap-2">
            {open.map((r) => {
              const plan = findPlan(r.plan);
              return (
                <div key={r.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{title(r.event_id) || r.event_text || "Event not given"}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{plan ? `${plan.name} · KSh ${plan.price.toLocaleString("en-KE")}` : r.plan} · {r.name} · <b className="text-gray-700">{r.contact}</b> · {new Date(r.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</p>
                      {r.message && <p className="text-xs text-gray-600 mt-1">“{r.message}”</p>}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {r.event_id && <button onClick={async () => { await post({ action: "feature", event_id: r.event_id, days: plan?.days || 7 }, "Featured."); await post({ action: "status", id: r.id, status: "done" }, "Featured and marked done."); }} className={btn + " bg-red-600 text-white"}>Paid — feature {plan?.days || 7} days</button>}
                      <button onClick={() => post({ action: "status", id: r.id, status: "done" }, "Marked done.")} className={btn + " border border-gray-300 text-gray-700"}>Done</button>
                      <button onClick={() => post({ action: "status", id: r.id, status: "declined" }, "Declined.")} className={btn + " text-rose-400"}>Decline</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="text-gray-900 font-bold mb-3">Feature an event</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <select value={pick} onChange={(e) => setPick(e.target.value)} className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900">
              <option value="">Choose an upcoming event…</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.title} — {e.date.split(" - ")[0]}{featuredNow(e) ? " (featured)" : ""}</option>)}
            </select>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900">
              {[3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
            <button disabled={!pick} onClick={() => post({ action: "feature", event_id: Number(pick), days }, "Featured.")} className="bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-full disabled:opacity-50">Feature</button>
          </div>
        </section>

        <section>
          <h2 className="text-gray-900 font-bold mb-3">Featured now ({featured.length})</h2>
          {featured.length === 0 && <p className="text-gray-500 text-sm">Nothing featured right now.</p>}
          <div className="flex flex-col gap-2">
            {featured.map((e) => (
              <div key={e.id} className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl p-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{e.title}</p>
                  <p className="text-xs text-gray-500">Until {until(e.featured_until!)} · {e.location}</p>
                </div>
                <button onClick={() => post({ action: "feature", event_id: e.id, days: 7 }, "Extended 7 days.")} className={btn + " border border-gray-300 text-gray-700"}>+7 days</button>
                <button onClick={() => post({ action: "unfeature", event_id: e.id }, "Stopped.")} className={btn + " text-rose-400"}>Stop</button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
