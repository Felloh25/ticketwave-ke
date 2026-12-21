"use client";
import { FiCheckCircle } from "react-icons/fi";
import { useState } from "react";
import Link from "next/link";
import { CLUB_CATEGORIES } from "@/lib/clubs";

const EMPTY = { name: "", category: "", town: "", area: "", blurb: "", meets: "", cost: "", how_to_join: "", website: "", instagram: "", description: "", contact: "", company: "" };

export function SuggestClubForm() {
  const [f, setF] = useState(EMPTY);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setState("sending");
    try {
      const res = await fetch("/api/clubs/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Couldn't send it. Please try again.");
        setState("idle");
        return;
      }
      setState("done");
    } catch {
      setError("No connection. Please try again.");
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="text-center bg-gray-50 border border-gray-200 rounded-3xl p-10">
        <FiCheckCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Thanks — we got it!</h2>
        <p className="text-gray-600 text-sm mb-6">We&apos;ll check the details and add <b>{f.name}</b> to the list soon.</p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/clubs" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">Back to clubs</Link>
          <button onClick={() => { setF(EMPTY); setState("idle"); }} className="border border-gray-300 text-gray-900 px-6 py-3 rounded-full text-sm font-semibold hover:bg-gray-100 transition">Add another</button>
        </div>
      </div>
    );
  }

  const field = "w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600";
  const label = "block text-sm font-semibold text-gray-900 mb-1.5";
  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className={label} htmlFor="c-name">Club name *</label>
        <input id="c-name" required maxLength={80} value={f.name} onChange={set("name")} placeholder="e.g. Kisumu Lakeside Runners" className={field} />
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <div>
          <label className={label} htmlFor="c-cat">Type of club *</label>
          <select id="c-cat" required value={f.category} onChange={set("category")} className={field}>
            <option value="">Choose…</option>
            {CLUB_CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="c-town">Town *</label>
          <input id="c-town" required maxLength={40} value={f.town} onChange={set("town")} placeholder="e.g. Nairobi, Mombasa, Kisumu" className={field} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="c-blurb">In one line, what is it?</label>
        <input id="c-blurb" maxLength={140} value={f.blurb} onChange={set("blurb")} placeholder="e.g. Easy Saturday runs by the lake, all paces welcome" className={field} />
      </div>
      <div className="grid sm:grid-cols-3 gap-5">
        <div>
          <label className={label} htmlFor="c-meets">When do you meet?</label>
          <input id="c-meets" maxLength={80} value={f.meets} onChange={set("meets")} placeholder="Saturdays, 7 AM" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="c-area">Where?</label>
          <input id="c-area" maxLength={80} value={f.area} onChange={set("area")} placeholder="Dunga Beach" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="c-cost">Cost</label>
          <input id="c-cost" maxLength={60} value={f.cost} onChange={set("cost")} placeholder="Free / KSh 300 per meet" className={field} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="c-join">How do new people join?</label>
        <textarea id="c-join" rows={2} maxLength={400} value={f.how_to_join} onChange={set("how_to_join")} placeholder="Just show up / DM us on Instagram for the WhatsApp group…" className={field} />
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <div>
          <label className={label} htmlFor="c-web">Website or link</label>
          <input id="c-web" maxLength={300} value={f.website} onChange={set("website")} placeholder="https://…" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="c-ig">Instagram</label>
          <input id="c-ig" maxLength={60} value={f.instagram} onChange={set("instagram")} placeholder="@yourclub" className={field} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="c-desc">Tell people more (optional)</label>
        <textarea id="c-desc" rows={4} maxLength={1500} value={f.description} onChange={set("description")} placeholder="Who is it for? What happens at a meet-up?" className={field} />
      </div>
      <div>
        <label className={label} htmlFor="c-contact">Your name or contact (only we see this)</label>
        <input id="c-contact" maxLength={120} value={f.contact} onChange={set("contact")} placeholder="So we can ask if something is unclear" className={field} />
      </div>
      {/* Hidden from people; bots fill it in. */}
      <input type="text" name="company" value={f.company} onChange={set("company")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="w-full bg-red-600 text-white py-3.5 rounded-full font-bold text-sm hover:bg-red-700 transition disabled:opacity-60">
        {state === "sending" ? "Sending…" : "Add this club"}
      </button>
      <p className="text-xs text-gray-400 text-center">Free. We check every club before it goes live.</p>
    </form>
  );
}
