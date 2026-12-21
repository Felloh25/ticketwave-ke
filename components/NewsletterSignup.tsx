"use client";
import { FiMail } from "react-icons/fi";
import { useState } from "react";
import { CITIES } from "@/lib/cities";

/** "Get the weekend list every Thursday" email signup. */
export function NewsletterSignup({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [hp, setHp] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, city: city || null, website: hp }),
      });
      const json = await res.json();
      if (!res.ok) {
        setState("error");
        setMsg(json.error || "Something went wrong.");
      } else {
        setState("done");
        setMsg(json.already ? "You're already on the list — see you Thursday!" : "You're in! The weekend list lands in your inbox every Thursday.");
      }
    } catch {
      setState("error");
      setMsg("No connection — please try again.");
    }
  }

  if (state === "done") {
    return <p className="text-sm font-semibold text-red-600">{msg}</p>;
  }

  return (
    <form onSubmit={submit} className="w-full">
      {!compact && (
        <>
          <p className="text-gray-900 font-bold mb-1"><FiMail className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />What&apos;s on this weekend — in your inbox</p>
          <p className="text-gray-500 text-sm mb-3">Every Thursday: the best events, matches and movies. Free, unsubscribe anytime.</p>
        </>
      )}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          aria-label="Your email"
          className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-full px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600/50"
        />
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="Your town (optional)"
          className="bg-gray-50 border border-gray-200 rounded-full px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-red-600/50">
          <option value="">All of Kenya</option>
          {CITIES.map((c) => (
            <option key={c.slug} value={c.name}>{c.name}</option>
          ))}
        </select>
        {/* Honeypot: hidden from people, bots fill it in */}
        <input type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} className="hidden" aria-hidden="true" />
        <button
          disabled={state === "sending"}
          className="bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-full hover:bg-red-700 transition disabled:opacity-60 whitespace-nowrap">
          {state === "sending" ? "Joining…" : "Get the list"}
        </button>
      </div>
      {state === "error" && <p className="text-xs text-rose-400 mt-2">{msg}</p>}
    </form>
  );
}
