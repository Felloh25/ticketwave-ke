"use client";
import { useState } from "react";
import { FiCheckCircle } from "react-icons/fi";
import { PROMO_PLANS } from "@/lib/featured";

type Option = { id: number; title: string; date: string };

export function PromoteForm({ events, initialEvent }: { events: Option[]; initialEvent?: number }) {
  const [f, setF] = useState({
    event_id: initialEvent && events.some((e) => e.id === initialEvent) ? String(initialEvent) : "",
    event_text: "", name: "", contact: "", plan: PROMO_PLANS[0].id, message: "", company: "",
  });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setState("sending");
    try {
      const res = await fetch("/api/promote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, event_id: Number(f.event_id) || null }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setError(json.error || "Couldn't send it."); setState("idle"); return; }
      setState("done");
    } catch {
      setError("No connection. Please try again.");
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="text-center bg-gray-50 border border-gray-200 rounded-3xl p-10">
        <FiCheckCircle className="w-12 h-12 mx-auto mb-4 text-red-600" aria-hidden="true" />
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Request received</h3>
        <p className="text-gray-600 text-sm">We&apos;ll contact you on <b>{f.contact}</b> with the M-Pesa payment details. Your event goes to the top as soon as payment is confirmed.</p>
      </div>
    );
  }

  const field = "w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600";
  const label = "block text-sm font-semibold text-gray-900 mb-1.5";
  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className={label} htmlFor="p-event">Your event</label>
        <select id="p-event" value={f.event_id} onChange={set("event_id")} className={field}>
          <option value="">It&apos;s not on TicketWave yet</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.title} — {e.date.split(" - ")[0]}</option>)}
        </select>
      </div>
      {!f.event_id && (
        <div>
          <label className={label} htmlFor="p-text">Event name or link</label>
          <input id="p-text" maxLength={300} value={f.event_text} onChange={set("event_text")} placeholder="e.g. Reggae Night, Saturday at Alchemist — or a ticket link" className={field} />
        </div>
      )}
      <div>
        <span className={label}>Plan</span>
        <div className="grid sm:grid-cols-2 gap-3">
          {PROMO_PLANS.map((p) => (
            <label key={p.id} className={"cursor-pointer rounded-2xl border p-4 transition " + (f.plan === p.id ? "border-red-600 bg-red-600/10" : "border-gray-200 bg-gray-50 hover:border-gray-300")}>
              <input type="radio" name="plan" value={p.id} checked={f.plan === p.id} onChange={set("plan")} className="sr-only" />
              <span className="block text-gray-900 font-bold">{p.name}</span>
              <span className="block text-red-600 font-extrabold text-lg">KSh {p.price.toLocaleString("en-KE")} <span className="text-xs text-gray-500 font-medium">/ {p.days} days</span></span>
            </label>
          ))}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <div>
          <label className={label} htmlFor="p-name">Your name</label>
          <input id="p-name" required maxLength={80} value={f.name} onChange={set("name")} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="p-contact">WhatsApp number or email</label>
          <input id="p-contact" required maxLength={120} value={f.contact} onChange={set("contact")} placeholder="07… or you@email.com" className={field} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="p-msg">Anything else? (optional)</label>
        <textarea id="p-msg" rows={3} maxLength={600} value={f.message} onChange={set("message")} placeholder="Dates you want, towns you're targeting…" className={field} />
      </div>
      <input type="text" name="company" value={f.company} onChange={set("company")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="w-full bg-red-600 text-white py-3.5 rounded-full font-bold text-sm hover:bg-red-700 transition disabled:opacity-60">
        {state === "sending" ? "Sending…" : "Request a featured spot"}
      </button>
      <p className="text-xs text-gray-400 text-center">No payment now. We&apos;ll send M-Pesa details and confirm before anything starts.</p>
    </form>
  );
}
