"use client";
import { FiCamera, FiCheckCircle, FiEdit3, FiImage } from "react-icons/fi";
import { useRef, useState } from "react";
import Link from "next/link";

const CATEGORIES = ["Music", "Tech", "Food", "Sports", "Art", "Comedy", "Networking", "Family", "Education", "Travel", "Movies"];

type Fields = {
  title: string;
  date: string;
  time: string;
  end_date: string;
  end_time: string;
  venue: string;
  town: string;
  price: string;
  category: string;
  description: string;
  link: string;
};

const EMPTY: Fields = { title: "", date: "", time: "", end_date: "", end_time: "", venue: "", town: "", price: "", category: "Music", description: "", link: "" };

// "7:00 PM" <-> "19:00" for the time picker
function to24(t: string): string {
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return "";
  let h = parseInt(m[1], 10);
  const ap = m[3]?.toUpperCase();
  if (ap === "PM" && h < 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}
function to12(t: string): string {
  const m = t.match(/^(\d{2}):(\d{2})$/);
  if (!m) return "";
  const h = parseInt(m[1], 10);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
}

export default function SubmitPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"upload" | "reading" | "review" | "sending" | "done">("upload");
  const [preview, setPreview] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [honey, setHoney] = useState("");
  const [result, setResult] = useState<{ message: string; event_id?: number | null } | null>(null);

  const set = (k: keyof Fields, v: string) => setFields((f) => ({ ...f, [k]: v }));

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setNote(null);
    if (file.size > 6 * 1024 * 1024) {
      setError("That image is too big (max 6 MB). A screenshot works great.");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setStep("reading");
    const form = new FormData();
    form.append("poster", file);
    try {
      const res = await fetch("/api/submit/read-poster", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Couldn't upload the poster.");
        setStep("upload");
        return;
      }
      setImageUrl(json.image_url);
      const f = json.fields;
      if (f) {
        if (!f.is_event_poster) setNote("This doesn't look like an event poster — if it is, please fill in the details below.");
        else if (f.in_kenya === false) setNote("This event looks like it's outside Kenya. We only list events in Kenya.");
        else setNote("We read these details from the poster — please check them before sharing.");
        setFields({
          title: f.title || "",
          date: f.date || "",
          time: f.time ? to24(f.time) : "",
          end_date: "",
          end_time: "",
          venue: f.venue || "",
          town: f.town || "",
          price: f.price === null || f.price === undefined ? "" : String(f.price),
          category: f.category || "Music",
          description: f.description || "",
          link: f.link || "",
        });
      } else {
        setNote(json.note || "Please fill in the details from the poster.");
        setFields(EMPTY);
      }
      setStep("review");
    } catch {
      setError("No connection. Please try again.");
      setStep("upload");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStep("sending");
    try {
      const res = await fetch("/api/submit/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          time: fields.time ? to12(fields.time) : null,
          end_time: fields.end_time ? to12(fields.end_time) : null,
          price: fields.price === "" ? 0 : Number(fields.price),
          image_url: imageUrl,
          confirm,
          website: honey,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Something went wrong.");
        setStep("review");
        return;
      }
      setResult({ message: json.message, event_id: json.event_id });
      setStep("done");
    } catch {
      setError("No connection. Please try again.");
      setStep("review");
    }
  }

  function reset() {
    setStep("upload");
    setPreview(null);
    setImageUrl("");
    setFields(EMPTY);
    setNote(null);
    setError(null);
    setConfirm(false);
    setResult(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const input = "w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-600";
  const label = "block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5";

  return (
    <div className="min-h-screen bg-white">
      <section className="relative overflow-hidden border-b border-gray-200 px-6 py-14 text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-6">
            Share an event
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-3">Seen a poster? Share it.</h1>
          <p className="text-gray-600 max-w-xl mx-auto">
            Spotted an event on Instagram, TikTok, WhatsApp or a wall? Upload the poster or a screenshot — we&apos;ll read the
            details and add it for everyone once it&apos;s checked.
          </p>
        </div>
      </section>

      <div className="max-w-2xl mx-auto px-6 py-10">
        {error && <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-2xl p-4 mb-6 text-sm">{error}</div>}

        {step === "upload" && (
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onFile(e.dataTransfer.files?.[0]);
            }}
            className="block border-2 border-dashed border-gray-300 hover:border-red-600 rounded-3xl p-12 text-center cursor-pointer transition">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <FiCamera className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 font-semibold mb-1">Upload the event poster</p>
            <p className="text-gray-500 text-sm">Tap to take a photo or choose a screenshot · JPG, PNG or WEBP · up to 6 MB</p>
          </label>
        )}

        {step === "upload" && (
          <div className="text-center mt-6">
            <p className="text-gray-500 text-sm mb-3">No poster?</p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setNote("Fill in the event details below. A poster isn't required — we'll use a TicketWave image.");
                setFields(EMPTY);
                setStep("review");
              }}
              className="border border-gray-300 hover:border-red-600 text-gray-900 text-sm font-semibold px-6 py-3 rounded-full transition">
              <FiEdit3 className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Type the details myself
            </button>
          </div>
        )}

        {step === "reading" && (
          <div className="text-center py-16">
            {preview && <img src={preview} alt="Your poster" className="max-h-72 mx-auto rounded-2xl mb-6 border border-gray-200" />}
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-gray-600 text-sm">Reading the poster…</p>
          </div>
        )}

        {(step === "review" || step === "sending") && (
          <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-6">
            <div>
              {preview ? (
                <img src={preview} alt="Your poster" className="w-full rounded-2xl border border-gray-200" />
              ) : (
                <div className="w-full md:aspect-[3/4] rounded-2xl border-2 border-dashed border-gray-300 flex md:flex-col items-center justify-center gap-2 text-center p-4">
                  <FiImage className="w-7 h-7 md:w-8 md:h-8 mx-auto" aria-hidden="true" />
                  <p className="text-xs text-gray-500">No poster — we&apos;ll use a TicketWave image</p>
                </div>
              )}
              <button type="button" onClick={reset} className="text-xs text-gray-500 hover:text-gray-900 mt-2">
                {preview ? "Use a different poster" : "Upload a poster instead"}
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {note && <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl p-3">{note}</p>}
              <div>
                <label className={label}>Event name</label>
                <input className={input} value={fields.title} onChange={(e) => set("title", e.target.value)} required maxLength={150} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Date</label>
                  <input type="date" className={input} value={fields.date} onChange={(e) => set("date", e.target.value)} required />
                </div>
                <div>
                  <label className={label}>Start time</label>
                  <input type="time" className={input} value={fields.time} onChange={(e) => set("time", e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Ends (optional)</label>
                  <input type="date" className={input} value={fields.end_date} min={fields.date || undefined} onChange={(e) => set("end_date", e.target.value)} />
                </div>
                <div>
                  <label className={label}>End time (optional)</label>
                  <input type="time" className={input} value={fields.end_time} onChange={(e) => set("end_time", e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Venue</label>
                  <input className={input} value={fields.venue} onChange={(e) => set("venue", e.target.value)} placeholder="e.g. Uhuru Gardens" maxLength={120} />
                </div>
                <div>
                  <label className={label}>Town</label>
                  <input className={input} value={fields.town} onChange={(e) => set("town", e.target.value)} placeholder="e.g. Nairobi" required maxLength={60} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Price (KES)</label>
                  <input type="number" min={0} className={input} value={fields.price} onChange={(e) => set("price", e.target.value)} placeholder="0 = free" />
                </div>
                <div>
                  <label className={label}>Category</label>
                  <select className={input} value={fields.category} onChange={(e) => set("category", e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={label}>Tickets / info link (optional)</label>
                <input type="url" className={input} value={fields.link} onChange={(e) => set("link", e.target.value)} placeholder="https://…" />
              </div>
              <div>
                <label className={label}>About the event</label>
                <textarea
                  className={input}
                  rows={3}
                  value={fields.description}
                  onChange={(e) => set("description", e.target.value)}
                  maxLength={600}
                  required={!imageUrl}
                  minLength={imageUrl ? undefined : 20}
                  placeholder={imageUrl ? "" : "What's happening, who's performing, what to expect…"}
                />
              </div>
              {/* hidden from people, catches bots */}
              <input type="text" tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} className="hidden" aria-hidden="true" />
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="mt-1" />
                This is a public event in Kenya that anyone can attend.
              </label>
              <button
                type="submit"
                disabled={step === "sending" || !confirm}
                className="bg-red-600 text-white py-3.5 rounded-full text-sm font-bold hover:bg-red-700 transition disabled:opacity-50">
                {step === "sending" ? "Sharing…" : "Share this event"}
              </button>
              <p className="text-xs text-gray-500">Events are checked by our team before they go live.</p>
            </div>
          </form>
        )}

        {step === "done" && result && (
          <div className="text-center py-14">
            <FiCheckCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 text-lg font-semibold mb-2">{result.message}</p>
            <div className="flex flex-wrap gap-3 justify-center mt-6">
              {result.event_id && (
                <Link href={"/events/" + result.event_id} className="border border-gray-200 text-gray-900 px-6 py-3 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
                  See the event
                </Link>
              )}
              <button onClick={reset} className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
                Share another poster
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
