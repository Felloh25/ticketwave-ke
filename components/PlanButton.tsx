"use client";
import { FiUsers } from "react-icons/fi";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { planToken } from "@/components/PlanBoard";

/** "Plan with friends": makes a shareable who's-coming link for this event. */
export function PlanButton({ eventId, className = "" }: { eventId: number; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function start() {
    try {
      setName(localStorage.getItem("tw_plan_name") || "");
    } catch {}
    setOpen(true);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Add your name so your friends know who's inviting them.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem("tw_plan_name", name.trim());
    } catch {}
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: eventId, host_name: name.trim(), title: title.trim(), token: planToken() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Something went wrong.");
        setBusy(false);
      } else {
        router.push("/p/" + json.code);
      }
    } catch {
      setError("No connection — please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={start}
        className={"flex items-center justify-center gap-2 border border-red-600/50 text-red-600 font-bold rounded-full hover:bg-red-600/10 transition " + className}>
        <FiUsers className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Plan with friends
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4" onClick={() => !busy && setOpen(false)}>
          <form onSubmit={create} onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-gray-50 border border-gray-200 rounded-3xl p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Plan it with friends</h2>
            <p className="text-sm text-gray-500 mb-5">
              Get a link for your WhatsApp group. Friends tap <b>I&apos;m in</b>, <b>Maybe</b> or <b>Can&apos;t</b> — no sign-up — and everyone sees who&apos;s coming.
            </p>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1">Your name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoFocus placeholder="e.g. Felix"
              className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600/50 mb-3" />
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1">Group name (optional)</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={50} placeholder="e.g. Campus squad"
              className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600/50 mb-4" />
            {error && <p className="text-xs text-rose-400 mb-3">{error}</p>}
            <div className="flex gap-2">
              <button disabled={busy} className="flex-1 bg-red-600 text-white font-bold py-3 rounded-full hover:bg-red-700 transition disabled:opacity-60">
                {busy ? "Making your link…" : "Make the plan"}
              </button>
              <button type="button" disabled={busy} onClick={() => setOpen(false)} className="px-5 border border-gray-300 text-gray-700 rounded-full">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
