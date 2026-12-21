"use client";
import { useEffect, useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { ANSWERS, type PlanAnswer } from "@/lib/plan-answers";

type Resp = { name: string; answer: PlanAnswer; me: boolean };

/** Browser-only id so each person has one answer they can change. */
export function planToken(): string {
  try {
    let t = localStorage.getItem("tw_plan_token");
    if (!t) {
      t = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("tw_plan_token", t);
    }
    return t;
  } catch {
    return "";
  }
}

export function PlanBoard({ code, initial, shareText }: { code: string; initial: Resp[]; shareText: string }) {
  const [list, setList] = useState<Resp[]>(initial);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<PlanAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");

  // Find out which answer (if any) is mine, and remember my name
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = localStorage.getItem("tw_plan_name");
        if (saved && !cancelled) setName(saved);
      } catch {}
      if (!cancelled) setLink(window.location.href.split("#")[0]);
      const res = await fetch("/api/plans/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, token: planToken(), peek: true }),
      }).catch(() => null);
      if (res?.ok && !cancelled) setList((await res.json()).responses);
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  const mine = list.find((r) => r.me);

  async function answer(a: PlanAnswer) {
    const n = name.trim();
    if (!n) {
      setError("Type your name first so your friends know it's you.");
      return;
    }
    setBusy(a);
    setError(null);
    try {
      localStorage.setItem("tw_plan_name", n);
    } catch {}
    try {
      const res = await fetch("/api/plans/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name: n, answer: a, token: planToken() }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Something went wrong.");
      else setList(json.responses);
    } catch {
      setError("No connection — please try again.");
    }
    setBusy(null);
  }

  const wa = "https://wa.me/?text=" + encodeURIComponent(shareText + "\n" + link);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div>
      {/* Answer */}
      <div className="bg-gray-50 border border-gray-200 rounded-[20px] p-5 mb-6">
        <p className="text-gray-900 font-bold mb-3">{mine ? `You said: ${ANSWERS.find((x) => x.id === mine.answer)?.label}` : "Are you coming?"}</p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          aria-label="Your name"
          maxLength={30}
          className="w-full bg-white border border-gray-200 rounded-full px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600/50 mb-3"
        />
        <div className="grid grid-cols-3 gap-2">
          {ANSWERS.map((a) => {
            const active = mine?.answer === a.id;
            return (
              <button
                key={a.id}
                onClick={() => answer(a.id)}
                disabled={busy !== null}
                className={"rounded-2xl py-3 text-sm font-bold border transition disabled:opacity-60 " +
                  (active ? "bg-red-600 text-white border-red-600" : "bg-white border-gray-200 text-gray-900 hover:border-red-600/40")}>
                <a.icon className="block mx-auto w-5 h-5 mb-1" aria-hidden="true" />
                {busy === a.id ? "…" : a.label}
              </button>
            );
          })}
        </div>
        {error && <p className="text-xs text-rose-400 mt-3">{error}</p>}
      </div>

      {/* Who's coming */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {ANSWERS.map((a) => {
          const people = list.filter((r) => r.answer === a.id);
          return (
            <div key={a.id} className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
              <p className="text-sm font-bold text-gray-900 mb-2">
                <a.icon className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />{a.label} <span className="text-gray-500 font-medium">· {people.length}</span>
              </p>
              {people.length === 0 ? (
                <p className="text-xs text-gray-400">No one yet</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {people.map((p, i) => (
                    <span key={i} className={"text-xs rounded-full px-2.5 py-1 " + (p.me ? "bg-red-600 text-white font-bold" : "bg-white border border-gray-200 text-gray-700")}>
                      {p.name}{p.me ? " (you)" : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Invite more */}
      <div className="flex flex-col sm:flex-row gap-3">
        <a href={wa} target="_blank" rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 bg-[#25D366] text-[#fff] font-bold py-3.5 rounded-full hover:opacity-90 transition">
          <FaWhatsapp className="text-lg" /> Invite friends on WhatsApp
        </a>
        <button onClick={copy} className="flex-1 border border-gray-200 text-gray-900 font-semibold py-3.5 rounded-full hover:bg-gray-50 transition">
          {copied ? "✓ Link copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
