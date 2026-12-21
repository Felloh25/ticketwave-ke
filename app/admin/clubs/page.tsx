"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CLUB_CATEGORIES, clubStyle, type Club } from "@/lib/clubs";

type Row = Club & { status: string; submitted_by?: string | null; created_at?: string };
type Form = {
  id?: number; name: string; category: string; town: string; area: string; blurb: string; description: string;
  meets: string; cost: string; how_to_join: string; website: string; instagram: string; tags: string;
  featured: boolean; status: string;
};
const EMPTY: Form = { name: "", category: "Running", town: "Nairobi", area: "", blurb: "", description: "", meets: "", cost: "", how_to_join: "", website: "", instagram: "", tags: "", featured: false, status: "approved" };
const toForm = (c: Row): Form => ({
  id: c.id, name: c.name, category: c.category, town: c.town, area: c.area || "", blurb: c.blurb || "", description: c.description || "",
  meets: c.meets || "", cost: c.cost || "", how_to_join: c.how_to_join || "", website: c.website || "", instagram: c.instagram || "",
  tags: (c.tags || []).join(", "), featured: !!c.featured, status: c.status,
});

export default function AdminClubsPage() {
  const [items, setItems] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"pending" | "approved" | "hidden">("pending");
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/clubs", { cache: "no-store" });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(json.error || "Couldn't load.");
        else {
          setItems(json.clubs);
          if (!json.clubs.some((c: Row) => c.status === "pending")) setTab((t) => (t === "pending" ? "approved" : t));
        }
      } catch {
        if (!cancelled) setError("No connection.");
      }
    })();
    return () => { cancelled = true; };
  }, [reload]);

  const count = (s: string) => (items || []).filter((c) => c.status === s).length;
  const shown = (items || []).filter((c) => c.status === tab);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  async function post(body: object, okMsg: string) {
    setMsg(null);
    const res = await fetch("/api/admin/clubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(json.error || "Couldn't save"); return false; }
    setMsg(okMsg);
    setReload((r) => r + 1);
    return true;
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    if (await post(form, form.id ? "Saved." : "Added.")) setForm(null);
    setSaving(false);
  }
  async function remove(c: Row) {
    if (!confirm(`Delete "${c.name}" for good? (Use Hide if you might want it back.)`)) return;
    const res = await fetch("/api/admin/clubs?id=" + c.id, { method: "DELETE" });
    if (res.ok) setReload((r) => r + 1); else setMsg("Couldn't delete");
  }

  const input = "w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600";
  const label = "block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1";
  const tabBtn = (t: typeof tab, text: string) => (
    <button onClick={() => setTab(t)} className={"px-4 py-2 rounded-full text-sm border " + (tab === t ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600")}>
      {text} ({count(t)})
    </button>
  );

  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-gray-200 px-6 py-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin" className="text-xs text-gray-500 hover:text-gray-900">← Admin</Link>
          <h1 className="text-gray-900 font-bold text-xl">Clubs & communities</h1>
          <p className="text-gray-500 text-xs">Shown on /clubs. People&apos;s suggestions wait under &quot;To check&quot;.</p>
        </div>
        <button onClick={() => { setForm({ ...EMPTY }); setMsg(null); }} className="bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-full hover:bg-red-700 transition">+ Add a club</button>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">
        {msg && <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl p-3 mb-4">{msg}</p>}
        {error && <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 mb-4">{error}</p>}

        {form && (
          <form onSubmit={save} className="bg-gray-50 border border-gray-200 rounded-2xl p-5 mb-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2"><label className={label}>Name</label><input className={input} required value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div><label className={label}>Type</label>
              <select className={input} value={form.category} onChange={(e) => set("category", e.target.value)}>
                {CLUB_CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.emoji} {c.name}</option>)}
              </select></div>
            <div><label className={label}>Town</label><input className={input} required value={form.town} onChange={(e) => set("town", e.target.value)} /></div>
            <div className="sm:col-span-2"><label className={label}>One line (shown on the card)</label><input className={input} value={form.blurb} onChange={(e) => set("blurb", e.target.value)} /></div>
            <div><label className={label}>When they meet</label><input className={input} value={form.meets} onChange={(e) => set("meets", e.target.value)} placeholder="Saturdays, early morning" /></div>
            <div><label className={label}>Where / area</label><input className={input} value={form.area} onChange={(e) => set("area", e.target.value)} /></div>
            <div><label className={label}>Cost (start with &quot;Free&quot; if free)</label><input className={input} value={form.cost} onChange={(e) => set("cost", e.target.value)} /></div>
            <div><label className={label}>Tags (comma separated)</label><input className={input} value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="Beginners, Women, Free" /></div>
            <div><label className={label}>Website (https://…)</label><input className={input} value={form.website} onChange={(e) => set("website", e.target.value)} /></div>
            <div><label className={label}>Instagram handle</label><input className={input} value={form.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="clubname" /></div>
            <div className="sm:col-span-2"><label className={label}>How to join</label><textarea className={input} rows={2} value={form.how_to_join} onChange={(e) => set("how_to_join", e.target.value)} /></div>
            <div className="sm:col-span-2"><label className={label}>About</label><textarea className={input} rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} /></div>
            <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> Popular (shown first)</label>
            <div><select className={input} value={form.status} onChange={(e) => set("status", e.target.value)}>
              <option value="approved">Live on the site</option><option value="pending">To check</option><option value="hidden">Hidden</option>
            </select></div>
            <div className="sm:col-span-2 flex gap-2 pt-2">
              <button disabled={saving} className="bg-red-600 text-white text-sm font-bold px-6 py-2.5 rounded-full hover:bg-red-700 transition disabled:opacity-50">{saving ? "Saving…" : form.id ? "Save changes" : "Add club"}</button>
              <button type="button" onClick={() => setForm(null)} className="border border-gray-300 text-gray-700 text-sm px-6 py-2.5 rounded-full">Cancel</button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-2 mb-4">
          {tabBtn("pending", "To check")}
          {tabBtn("approved", "Live")}
          {tabBtn("hidden", "Hidden")}
        </div>

        {!items && !error && <p className="text-gray-500 text-sm">Loading…</p>}
        {items && shown.length === 0 && <p className="text-gray-500 text-sm">{tab === "pending" ? "Nothing to check right now." : "None here."}</p>}
        <div className="flex flex-col gap-2">
          {shown.map((c) => (
            <div key={c.id} className="bg-gray-50 border border-gray-200 rounded-xl p-3">
              <div className="flex items-center gap-3">
                <span className={"w-11 h-11 shrink-0 rounded-lg bg-gradient-to-br flex items-center justify-center text-xl " + clubStyle(c.category).gradient}>{clubStyle(c.category).emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{c.featured && "⭐ "}{c.name}</p>
                  <p className="text-xs text-gray-500 truncate">{c.category} · {c.town}{c.meets ? " · " + c.meets : ""}{c.cost ? " · " + c.cost : ""}</p>
                </div>
                {c.status === "approved" && <Link href={"/clubs/" + c.slug} target="_blank" className="text-xs text-gray-500 hover:text-gray-900 px-2">View</Link>}
                {c.status !== "approved" && <button onClick={() => post({ id: c.id, only_status: true, status: "approved" }, `"${c.name}" is live.`)} className="text-xs bg-red-600 text-white font-bold rounded-full px-3 py-1.5">Approve</button>}
                {c.status !== "hidden" && <button onClick={() => post({ id: c.id, only_status: true, status: "hidden" }, `"${c.name}" hidden.`)} className="text-xs border border-gray-300 rounded-full px-3 py-1.5 text-gray-700">Hide</button>}
                <button onClick={() => { setForm(toForm(c)); setMsg(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-xs border border-gray-300 rounded-full px-3 py-1.5 text-gray-700">Edit</button>
                <button onClick={() => remove(c)} className="text-xs text-rose-400 px-2">Delete</button>
              </div>
              {c.status === "pending" && (
                <div className="mt-2 pl-14 text-xs text-gray-600 space-y-0.5">
                  {c.blurb && <p>“{c.blurb}”</p>}
                  {c.how_to_join && <p><b>Join:</b> {c.how_to_join}</p>}
                  {(c.website || c.instagram) && <p><b>Links:</b> {c.website} {c.instagram && "@" + c.instagram}</p>}
                  {c.submitted_by && <p><b>Sent by:</b> {c.submitted_by}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
