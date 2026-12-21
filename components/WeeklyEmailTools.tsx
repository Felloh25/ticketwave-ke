"use client";
import { useState } from "react";
import { FiEye, FiSend } from "react-icons/fi";
import { CITIES } from "@/lib/cities";

// Admin: preview this week's email for a town, or send a test copy to yourself.
export function WeeklyEmailTools() {
  const [town, setTown] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function sendTest() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/weekly-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city: town }),
      });
      const j = await res.json();
      setMsg(res.ok ? `Test sent to ${j.to}. Check your inbox (and spam).` : j.error || (j.errors || []).join(" ") || "Couldn't send the test.");
    } catch {
      setMsg("Couldn't send the test.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 mb-6">
      <p className="font-bold text-gray-900 mb-1">Thursday email</p>
      <p className="text-xs text-gray-500 mb-3">Goes out by itself every Thursday morning to everyone subscribed, with this weekend&apos;s events for their town.</p>
      <div className="flex flex-wrap items-center gap-2">
        <select value={town} onChange={(e) => setTown(e.target.value)} className="bg-white border border-gray-200 rounded-full px-3 py-2 text-sm text-gray-900">
          <option value="">All of Kenya</option>
          {CITIES.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <a href={`/api/admin/weekly-email${town ? `?city=${town}` : ""}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 border border-gray-200 text-gray-900 text-sm font-bold px-4 py-2 rounded-full">
          <FiEye aria-hidden="true" /> Preview
        </a>
        <button onClick={sendTest} disabled={busy} className="inline-flex items-center gap-1.5 bg-red-600 text-white text-sm font-bold px-4 py-2 rounded-full disabled:opacity-60">
          <FiSend aria-hidden="true" /> {busy ? "Sending…" : "Send me a test"}
        </button>
      </div>
      {msg && <p className="text-xs text-gray-600 mt-3">{msg}</p>}
    </div>
  );
}
