"use client";
import { FiCheckCircle } from "react-icons/fi";
import { useEffect, useState } from "react";
import Link from "next/link";
import { cleanEventDate, eventImage, onEventImageError } from "@/lib/event-display";
import type { DupGroup } from "@/lib/duplicates";

export default function DuplicatesPage() {
  const [groups, setGroups] = useState<DupGroup[] | null>(null);
  const [keep, setKeep] = useState<Record<number, number>>({}); // group index -> event id to keep
  const [skip, setSkip] = useState<Set<number>>(new Set()); // group indexes left alone
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/duplicates", { cache: "no-store" });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "Couldn't load duplicates.");
          return;
        }
        setGroups(json.groups);
        setKeep(Object.fromEntries(json.groups.map((g: DupGroup, i: number) => [i, g.keepId])));
        setSkip(new Set());
      } catch {
        if (!cancelled) setError("No connection.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const chosen = (groups || []).map((g, i) => ({ g, i })).filter(({ i }) => !skip.has(i));
  const toRemove = chosen.reduce((n, { g }) => n + g.events.length - 1, 0);

  async function removeDuplicates() {
    if (!groups || !toRemove) return;
    if (!confirm(`Delete ${toRemove} duplicate event(s)? Bookings, likes and reviews move to the copy you keep. This can't be undone.`)) return;
    setWorking(true);
    setDone(null);
    const merges = chosen.map(({ g, i }) => ({
      keepId: keep[i],
      removeIds: g.events.map((e) => e.id).filter((id) => id !== keep[i]),
    }));
    try {
      const res = await fetch("/api/admin/duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merges }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Something went wrong.");
      else {
        setDone(
          `Removed ${json.removed} duplicate(s).` +
            (json.failures?.length ? ` Couldn't finish: ${json.failures.join("; ")}.` : "")
        );
        setGroups(null);
        setReload((r) => r + 1);
      }
    } catch {
      setError("No connection.");
    }
    setWorking(false);
  }

  return (
    <main className="min-h-screen bg-white px-6 py-10">
      <div className="max-w-4xl mx-auto">
        <Link href="/admin" className="text-sm text-gray-500 hover:text-gray-900">← Back to admin</Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-4 mb-1">Duplicate events</h1>
        <p className="text-gray-500 text-sm mb-6">
          Events on the same day with very similar names. The best copy (bookings, real poster, a set time) is picked
          to keep — tap another to keep that one instead, or untick a group to leave it alone.
        </p>

        {done && <div className="bg-green-50 border border-green-200 text-green-800 rounded-2xl p-4 mb-6 text-sm font-medium">{done}</div>}
        {error && <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-2xl p-4 mb-6 text-sm">{error}</div>}

        {!groups && !error && (
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto my-20" />
        )}

        {groups && groups.length === 0 && (
          <div className="text-center py-20 border border-dashed border-gray-300 rounded-3xl">
            <FiCheckCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 font-semibold">No duplicates found</p>
          </div>
        )}

        {groups && groups.length > 0 && (
          <>
            <div className="sticky top-16 z-10 bg-white/95 backdrop-blur py-3 mb-4 flex items-center justify-between border-b border-gray-200">
              <p className="text-sm text-gray-700">
                <b>{groups.length}</b> groups · <b>{toRemove}</b> duplicates will be removed
              </p>
              <button
                onClick={removeDuplicates}
                disabled={working || !toRemove}
                className="bg-red-600 text-white px-5 py-2.5 rounded-full text-sm font-bold hover:bg-red-700 transition disabled:opacity-50">
                {working ? "Removing…" : `Remove ${toRemove} duplicates`}
              </button>
            </div>

            <div className="flex flex-col gap-5">
              {groups.map((g, i) => {
                const off = skip.has(i);
                return (
                  <div key={i} className={"border rounded-2xl p-4 " + (off ? "border-gray-200 opacity-50" : "border-gray-300")}>
                    <label className="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!off}
                        onChange={() =>
                          setSkip((s) => {
                            const n = new Set(s);
                            if (n.has(i)) n.delete(i);
                            else n.add(i);
                            return n;
                          })
                        }
                      />
                      {g.events.length} copies of &ldquo;{g.events.find((e) => e.id === keep[i])?.title}&rdquo;
                    </label>
                    <div className="flex flex-col gap-2">
                      {g.events.map((e) => {
                        const kept = keep[i] === e.id;
                        return (
                          <button
                            key={e.id}
                            type="button"
                            disabled={off}
                            onClick={() => setKeep((k) => ({ ...k, [i]: e.id }))}
                            className={"flex items-center gap-3 text-left rounded-xl p-2.5 border transition " +
                              (kept ? "border-green-500 bg-green-50" : "border-gray-200 hover:border-gray-300")}>
                            <img
                              src={eventImage(e.image_url, e.tag)}
                              onError={onEventImageError(e.tag)}
                              alt=""
                              className="w-14 h-12 object-cover rounded-lg flex-shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">{e.title}</p>
                              <p className="text-xs text-gray-500 truncate">
                                {cleanEventDate(e.date)} · {e.location} · {e.price ? "KES " + e.price.toLocaleString() : "price 0"}
                                {e.source === "scraped" ? " · scraped" : " · planner"}
                                {e.bookings ? ` · ${e.bookings} booked` : ""}
                              </p>
                            </div>
                            <span className={"text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0 " +
                              (kept ? "bg-green-600 text-white" : "bg-rose-500/15 text-rose-400")}>
                              {kept ? "KEEP" : "remove"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
