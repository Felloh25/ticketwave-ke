"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { EXPERIENCE_CATEGORIES, GOOD_FOR, priceFromLabel, type Experience } from "@/lib/experiences";
import { ExperienceArt } from "@/components/ExperienceCard";

type Form = {
  id?: number;
  name: string;
  category: string;
  activities: string;
  town: string;
  area: string;
  description: string;
  price_from: string;
  image_url: string;
  image_credit: string;
  website: string;
  phone: string;
  open_hours: string;
  good_for: string[];
  featured: boolean;
  status: "approved" | "hidden";
};

const EMPTY: Form = {
  name: "", category: "Adventure", activities: "", town: "", area: "", description: "", price_from: "",
  image_url: "", image_credit: "", website: "", phone: "", open_hours: "", good_for: [], featured: false, status: "approved",
};

function toForm(e: Experience): Form {
  return {
    id: e.id,
    name: e.name,
    category: e.category,
    activities: (e.activities || []).join(", "),
    town: e.town,
    area: e.area || "",
    description: e.description || "",
    price_from: e.price_from === null || e.price_from === undefined ? "" : String(e.price_from),
    image_url: e.image_url || "",
    image_credit: e.image_credit || "",
    website: e.website || "",
    phone: e.phone || "",
    open_hours: e.open_hours || "",
    good_for: e.good_for || [],
    featured: !!e.featured,
    status: e.status === "hidden" ? "hidden" : "approved",
  };
}

export default function AdminExperiencesPage() {
  const [items, setItems] = useState<Experience[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/experiences", { cache: "no-store" });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(json.error || "Couldn't load.");
        else setItems(json.experiences);
      } catch {
        if (!cancelled) setError("No connection.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (items || []).filter((e) => !n || `${e.name} ${e.town} ${e.category}`.toLowerCase().includes(n));
  }, [items, q]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("image", file);
    try {
      const res = await fetch("/api/admin/experiences", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) setMsg(json.error || "Upload failed");
      else setForm((f) => (f ? { ...f, image_url: json.image_url, image_credit: "" } : f));
    } catch {
      setMsg("No connection");
    }
    setUploading(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/experiences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, activities: form.activities }),
      });
      const json = await res.json();
      if (!res.ok) setMsg(json.error || "Couldn't save");
      else {
        setMsg(form.id ? "Saved." : "Added.");
        setForm(null);
        setReload((r) => r + 1);
      }
    } catch {
      setMsg("No connection");
    }
    setSaving(false);
  }

  async function remove(exp: Experience) {
    if (!confirm(`Delete "${exp.name}" for good? (Use "Hidden" instead if you might want it back.)`)) return;
    const res = await fetch("/api/admin/experiences?id=" + exp.id, { method: "DELETE" });
    if (res.ok) setReload((r) => r + 1);
    else setMsg("Couldn't delete");
  }

  const input = "w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600";
  const label = "block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1";

  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-gray-200 px-6 py-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin" className="text-xs text-gray-500 hover:text-gray-900">← Admin</Link>
          <h1 className="text-gray-900 font-bold text-xl">Experiences</h1>
          <p className="text-gray-500 text-xs">Things to do any day — shown on /experiences and on event pages in the same town.</p>
        </div>
        <button onClick={() => { setForm({ ...EMPTY }); setMsg(null); }} className="bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-full hover:bg-red-700 transition">
          + Add a place
        </button>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">
        {msg && <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl p-3 mb-4">{msg}</p>}
        {error && <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 mb-4">{error}</p>}

        {form && (
          <form onSubmit={save} className="bg-gray-50 border border-gray-200 rounded-2xl p-5 mb-8 grid grid-cols-1 md:grid-cols-[180px_1fr] gap-5">
            <div>
              <div className="h-40 rounded-xl overflow-hidden border border-gray-200 mb-2">
                <ExperienceArt exp={{ image_url: form.image_url || null, category: form.category, name: form.name, activities: form.activities.split(",") }} />
              </div>
              <label className="block text-center text-xs border border-gray-300 rounded-full py-2 cursor-pointer hover:bg-white/5">
                {uploading ? "Uploading…" : form.image_url ? "Change photo" : "Upload photo"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
              </label>
              {form.image_url && (
                <button type="button" onClick={() => setForm((f) => (f ? { ...f, image_url: "", image_credit: "" } : f))} className="block w-full text-center text-xs text-gray-500 mt-2">Remove photo</button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className={label}>Name</label>
                <input className={input} value={form.name} onChange={(e) => set("name", e.target.value)} required placeholder="e.g. GP Karting" />
              </div>
              <div>
                <label className={label}>Category</label>
                <select className={input} value={form.category} onChange={(e) => set("category", e.target.value)}>
                  {EXPERIENCE_CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.emoji} {c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={label}>Activities (comma separated)</label>
                <input className={input} value={form.activities} onChange={(e) => set("activities", e.target.value)} placeholder="Go-karting, Paintball" />
              </div>
              <div>
                <label className={label}>Town</label>
                <input className={input} value={form.town} onChange={(e) => set("town", e.target.value)} required placeholder="Nairobi" />
              </div>
              <div>
                <label className={label}>Area / address</label>
                <input className={input} value={form.area} onChange={(e) => set("area", e.target.value)} placeholder="Carnivore Rd, off Lang'ata Rd" />
              </div>
              <div>
                <label className={label}>Price from (KSh, empty = check price)</label>
                <input type="number" min={0} className={input} value={form.price_from} onChange={(e) => set("price_from", e.target.value)} />
              </div>
              <div>
                <label className={label}>Opening hours</label>
                <input className={input} value={form.open_hours} onChange={(e) => set("open_hours", e.target.value)} placeholder="Daily 9 AM – 6 PM" />
              </div>
              <div>
                <label className={label}>Website / booking link</label>
                <input className={input} value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://…" />
              </div>
              <div>
                <label className={label}>Phone</label>
                <input className={input} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="07…" />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Photo credit (only if the photo isn&apos;t yours)</label>
                <input className={input} value={form.image_credit} onChange={(e) => set("image_credit", e.target.value)} placeholder="Photo: Jane Doe / Wikimedia Commons, CC BY-SA 4.0" />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Description</label>
                <textarea className={input} rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Good for</label>
                <div className="flex flex-wrap gap-2">
                  {GOOD_FOR.map((g) => {
                    const on = form.good_for.includes(g);
                    return (
                      <button key={g} type="button"
                        onClick={() => set("good_for", on ? form.good_for.filter((x) => x !== g) : [...form.good_for, g])}
                        className={"px-3 py-1.5 rounded-full text-xs border " + (on ? "bg-red-600 text-white border-red-600" : "border-gray-300 text-gray-600")}>
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> Featured (shown first and on the homepage)
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={form.status === "hidden"} onChange={(e) => set("status", e.target.checked ? "hidden" : "approved")} /> Hidden from the site
              </label>
              <div className="sm:col-span-2 flex gap-2 pt-2">
                <button disabled={saving || uploading} className="bg-red-600 text-white text-sm font-bold px-6 py-2.5 rounded-full hover:bg-red-700 transition disabled:opacity-50">
                  {saving ? "Saving…" : form.id ? "Save changes" : "Add place"}
                </button>
                <button type="button" onClick={() => setForm(null)} className="border border-gray-300 text-gray-700 text-sm px-6 py-2.5 rounded-full">Cancel</button>
              </div>
            </div>
          </form>
        )}

        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places…" className={input + " mb-4"} />

        {!items && !error && <p className="text-gray-500 text-sm">Loading…</p>}
        {items && items.length === 0 && (
          <p className="text-gray-500 text-sm">No experiences yet. Run the experiences SQL in Supabase, or add one above.</p>
        )}
        <div className="flex flex-col gap-2">
          {shown.map((e) => (
            <div key={e.id} className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl p-2">
              <div className="w-16 h-12 rounded-lg overflow-hidden shrink-0"><ExperienceArt exp={e} /></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {e.featured && "⭐ "}{e.name}
                  {e.status === "hidden" && <span className="ml-2 text-[10px] uppercase bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full">hidden</span>}
                  {!e.image_url && <span className="ml-2 text-[10px] uppercase text-gray-500">no photo</span>}
                </p>
                <p className="text-xs text-gray-500 truncate">{e.category} · {e.town} · {priceFromLabel(e.price_from)}</p>
              </div>
              <Link href={"/experiences/" + e.slug} target="_blank" className="text-xs text-gray-500 hover:text-gray-900 px-2">View</Link>
              <button onClick={() => { setForm(toForm(e)); setMsg(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-xs border border-gray-300 rounded-full px-3 py-1.5 text-gray-700">Edit</button>
              <button onClick={() => remove(e)} className="text-xs text-rose-400 px-2">Delete</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
