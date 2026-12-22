"use client";
import { FiDownload, FiTag } from "react-icons/fi";
import { useCallback, useState, useEffect, Suspense } from "react";
import { MpesaWaiting, type PayResult } from "@/components/MpesaWaiting";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { TicketQr, formatTicketCode } from "@/components/TicketQr";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { cleanEventDate, eventDateRange, eventImage, isExternalSource, onEventImageError, placeLabel } from "@/lib/event-display";

// Online payments are switched off for now (see payments-disabled/README.md).
// Free events are reserved here; paid events are paid with M-Pesa once
// payments are switched on (otherwise they show "Sales coming soon").

type Event = {
  id: number;
  title: string;
  description: string;
  date: string;
  end_date?: string | null;
  location: string;
  price: number;
  tag: string;
  image_url: string;
  status: string;
  ticket_url: string | null;
  source: string | null;
};

const tagColors: Record<string, string> = {
  Music: "bg-green-600 text-white",
  Tech: "bg-purple-500 text-[#fff]",
  Food: "bg-orange-400 text-black",
  Sports: "bg-blue-400 text-[#fff]",
  Art: "bg-pink-400 text-[#fff]",
  Comedy: "bg-yellow-400 text-black",
  Networking: "bg-purple-400 text-[#fff]",
  Family: "bg-teal-500 text-[#fff]",
  Education: "bg-indigo-500 text-[#fff]",
  Travel: "bg-sky-500 text-[#fff]",
  Movies: "bg-fuchsia-500 text-[#fff]",
};


function TicketsPageContent() {
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get("id");
  const preselectedTitle = searchParams.get("event");

  const [events, setEvents] = useState<Event[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [trap, setTrap] = useState(""); // hidden spam trap: people never fill it
  const [submitted, setSubmitted] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [ticketCode, setTicketCode] = useState<string | null>(null);
  const [paying, setPaying] = useState<{ checkoutId: string; total: number } | null>(null);
  const [payTest, setPayTest] = useState(false);
  const [payOn, setPayOn] = useState(false); // from /api/pay/config
  const isBookable = (event: Event) => event.price === 0 || payOn;
  const onPaid = useCallback((r: PayResult) => {
    if (r.status !== "paid") return;
    setTicketCode(r.ticketCode ?? null);
    setEmailSent(true);
    setPaying(null);
    setSubmitted(true);
  }, []);

  useEffect(() => {
    async function fetchEvents() {
      let paymentsOn = false;
      try {
        const cfg = await fetch("/api/pay/config").then((r) => r.json());
        paymentsOn = Boolean(cfg.enabled);
        setPayOn(paymentsOn);
        setPayTest(Boolean(cfg.enabled && cfg.test));
      } catch {}
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching events:", error);
      } else {
        // Scraped events and events with their own ticket link are sold by
        // their organisers elsewhere — they're never booked through us.
        const list: Event[] = sortByEventDate(
          (data || []).filter((e) => !isExternalSource(e.source) && !e.ticket_url && isEventUpcoming(e))
        );
        setEvents(list);

        const match =
          (preselectedId && list.find((e) => String(e.id) === preselectedId)) ||
          (preselectedTitle && list.find((e) => e.title === preselectedTitle)) ||
          null;
        if (match) {
          setSelectedEvent(match);
          if (match.price === 0 || paymentsOn) setStep(2);
        }
      }
      setLoadingEvents(false);
    }
    fetchEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEvent || !isBookable(selectedEvent)) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: selectedEvent.id,
          quantity,
          name: form.name,
          email: form.email,
          phone: form.phone,
          company: trap,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
      } else if (data.paying && data.checkoutId) {
        setPaying({ checkoutId: data.checkoutId, total: Number(data.total) || 0 });
      } else {
        setEmailSent(Boolean(data.emailSent));
        setTicketCode(typeof data.ticketCode === "string" ? data.ticketCode : null);
        setSubmitted(true);
      }
    } catch {
      setError("Network error — please check your connection and try again.");
    }
    setLoading(false);
  }

  function resetBooking() {
    setSubmitted(false);
    setTicketCode(null);
    setStep(1);
    setQuantity(1);
    setSelectedEvent(null);
    setError("");
  }

  const inputClass = "bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-red-600/50 transition w-full";

  if (loadingEvents) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading events...</p>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-6 text-center">
        <div>
          <p className="text-gray-900 font-semibold mb-2">No events available right now</p>
          <p className="text-gray-500 text-sm">Check back soon — new events are added regularly.</p>
        </div>
      </div>
    );
  }

  if (submitted && selectedEvent) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-6 py-12">
        <div className="bg-white border border-gray-200 shadow-sm rounded-2xl p-8 md:p-12 text-center max-w-md w-full">
          <FiTag className="w-14 h-14 mx-auto mb-6 text-gray-400" aria-hidden="true" />
          <h2 className="text-2xl font-bold text-red-600 mb-2">{selectedEvent.price > 0 ? "Payment received!" : "Spot Reserved!"}</h2>
          <p className="text-gray-600 text-sm mb-6 leading-relaxed">
            You&apos;re booked for <span className="text-gray-900 font-medium">{selectedEvent.title}</span>.{" "}
            {emailSent ? (
              <>A confirmation has been sent to <span className="text-red-600">{form.email}</span>.</>
            ) : (
              <>Your booking is saved under <span className="text-red-600">{form.email}</span>.</>
            )}
          </p>
          {ticketCode && (
            <div className="flex flex-col items-center mb-6">
              <TicketQr code={ticketCode} size={200} />
              <p className="text-gray-900 text-sm font-semibold mt-3">Your entry pass</p>
              <p className="text-gray-500 text-xs mb-1">Show this QR code at the entrance.</p>
              <p className="font-mono text-sm text-gray-700 tracking-wider mb-3">{formatTicketCode(ticketCode)}</p>
              <a
                href={"/api/ticket-qr?code=" + ticketCode}
                download={"ticketwave-ticket-" + ticketCode.slice(0, 8) + ".png"}
                className="text-xs font-bold border border-red-600/40 text-red-600 px-4 py-2 rounded-full hover:bg-red-50 transition">
                <FiDownload className="inline -mt-0.5 mr-1" aria-hidden="true" />Save QR code to phone
              </a>
              <p className="text-gray-400 text-xs mt-3">
                Tip: take a screenshot too. It&apos;s also under My Tickets if you log in with {form.email}.
              </p>
            </div>
          )}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-6 text-left">
            <div className="flex justify-between mb-2">
              <span className="text-gray-500 text-xs">Event</span>
              <span className="text-gray-900 text-xs font-medium">{selectedEvent.title}</span>
            </div>
            <div className="flex justify-between mb-2">
              <span className="text-gray-500 text-xs">Date</span>
              <span className="text-gray-900 text-xs font-medium">{cleanEventDate(selectedEvent.date)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-200">
              <span className="text-gray-500 text-xs">Tickets</span>
              <span className="text-red-600 text-xs font-bold">{quantity} × {selectedEvent.price > 0 ? `KES ${selectedEvent.price.toLocaleString()}` : "Free"}</span>
            </div>
          </div>
          <button
            onClick={resetBooking}
            className="bg-red-600 text-white px-8 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition w-full">
            Book Another Event
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">

      {/* HEADER */}
      <section className="relative px-6 py-16 text-center border-b border-gray-200 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-red-600/5 to-transparent pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-red-600 border border-red-600/30 bg-red-600/10 px-4 py-1.5 rounded-full mb-4">
            Get Tickets
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 tracking-tight mb-3">
            Book your experience
          </h1>
          <p className="text-gray-500 text-sm max-w-md mx-auto">
            Reserve free events, or pay for tickets with M-Pesa. Your QR ticket comes by email straight away.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* STEP INDICATOR */}
        <div className="flex flex-wrap items-center justify-center gap-4 mb-12">
          {["Select Event", "Quantity", "Your Details"].map((label, i) => (
            <div key={label} className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <div className={"w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition " +
                  (step >= i + 1 ? "bg-red-600 text-white" : "bg-gray-100 text-gray-500")}>
                  {step > i + 1 ? "✓" : i + 1}
                </div>
                <span className={"text-xs font-medium transition " +
                  (step === i + 1 ? "text-gray-900" : "text-gray-400")}>
                  {label}
                </span>
              </div>
              {i < 2 && <div className="w-12 h-px bg-gray-100" />}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

          {/* MAIN CONTENT */}
          <div className="md:col-span-2">

            {/* STEP 1 */}
            {step === 1 && (
              <div>
                <h2 className="text-gray-900 font-bold text-lg mb-6">Select an event</h2>
                <div className="flex flex-col gap-4">
                  {events.map((event) => {
                    const bookable = isBookable(event);
                    const selected = selectedEvent?.id === event.id;
                    return (
                      <button
                        key={event.id}
                        onClick={() => {
                          setSelectedEvent(event);
                          setQuantity(1);
                        }}
                        className={"flex gap-4 items-center bg-gray-50 border rounded-2xl p-4 text-left transition w-full " +
                          (selected
                            ? "border-red-600/60 shadow-lg shadow-red-600/5"
                            : "border-gray-200 hover:border-gray-300") +
                          (bookable ? "" : " opacity-60")}>
                        <img
                          src={eventImage(event.image_url, event.tag)}
                    onError={onEventImageError(event.tag)}
                          alt={event.title}
                          className="w-20 h-16 object-cover rounded-xl flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <span className={"text-xs font-bold px-2 py-0.5 rounded-full mb-1 inline-block " + (tagColors[event.tag] || "bg-gray-400 text-black")}>
                            {event.tag}
                          </span>
                          <h3 className="text-gray-900 font-semibold text-sm truncate">{event.title}</h3>
                          <p className="text-gray-500 text-xs mt-0.5">{eventDateRange(event.date, event.end_date)}</p>
                          <p className="text-gray-500 text-xs">{placeLabel(event.location)}</p>
                        </div>
                        <span className={"text-[10px] font-bold px-2 py-1 rounded-full flex-shrink-0 " +
                          (bookable ? "bg-red-600/20 text-red-600" : "bg-gray-100 text-gray-600")}>
                          {event.price === 0 ? "FREE" : bookable ? `KES ${event.price.toLocaleString()}` : "Sales coming soon"}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedEvent && !isBookable(selectedEvent) && (
                  <p className="mt-6 text-sm text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                    Online ticket sales for <span className="text-gray-900">{selectedEvent.title}</span> are coming soon.
                    For now you can only reserve spots at free events.
                  </p>
                )}
                <button
                  onClick={() => selectedEvent && isBookable(selectedEvent) && setStep(2)}
                  disabled={!selectedEvent || !isBookable(selectedEvent)}
                  className="mt-6 bg-red-600 text-white px-8 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition w-full disabled:opacity-40 disabled:cursor-not-allowed">
                  Continue to Quantity
                </button>
              </div>
            )}

            {/* STEP 2 */}
            {step === 2 && selectedEvent && (
              <div>
                <button onClick={() => setStep(1)} className="text-gray-500 text-sm mb-6 flex items-center gap-2 hover:text-gray-900 transition">
                  ← Back to events
                </button>
                <h2 className="text-gray-900 font-bold text-lg mb-6">How many tickets?</h2>

                <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 mb-6">
                  <div className="flex justify-between items-center mb-4">
                    <p className="text-gray-900 font-medium text-sm">{selectedEvent && selectedEvent.price > 0 ? "Regular ticket" : "Free Entry"}</p>
                    <span className="text-red-600 font-bold text-sm">{selectedEvent && selectedEvent.price > 0 ? `KES ${selectedEvent.price.toLocaleString()} each` : "Free"}</span>
                  </div>
                  <p className="text-gray-900 font-medium text-sm mb-4">Quantity</p>
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="w-9 h-9 rounded-full border border-gray-200 text-gray-900 flex items-center justify-center hover:border-red-600/40 transition text-lg">
                      -
                    </button>
                    <span className="text-gray-900 font-bold text-lg w-8 text-center">{quantity}</span>
                    <button
                      onClick={() => setQuantity(Math.min(10, quantity + 1))}
                      className="w-9 h-9 rounded-full border border-gray-200 text-gray-900 flex items-center justify-center hover:border-red-600/40 transition text-lg">
                      +
                    </button>
                    <span className="text-gray-500 text-xs">Max 10 tickets</span>
                  </div>
                </div>

                <button
                  onClick={() => setStep(3)}
                  className="bg-red-600 text-white px-8 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition w-full">
                  Continue to Your Details
                </button>
              </div>
            )}

            {/* STEP 3 */}
            {step === 3 && selectedEvent && (
              <div>
                <button onClick={() => setStep(2)} className="text-gray-500 text-sm mb-6 flex items-center gap-2 hover:text-gray-900 transition">
                  ← Back to quantity
                </button>
                <h2 className="text-gray-900 font-bold text-lg mb-6">Your details</h2>

                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-xl mb-5">
                    {error}
                  </div>
                )}

                {paying ? (
                  <MpesaWaiting
                    checkoutId={paying.checkoutId}
                    amount={paying.total}
                    phone={form.phone}
                    onDone={onPaid}
                    onRetry={() => setPaying(null)}
                  />
                ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                  <input type="text" name="company" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-2">
                      <label className="text-xs text-gray-600 uppercase tracking-wider">Full Name</label>
                      <input
                        required
                        type="text"
                        placeholder="John Kamau"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="text-xs text-gray-600 uppercase tracking-wider">Email</label>
                      <input
                        required
                        type="email"
                        placeholder="john@email.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs text-gray-600 uppercase tracking-wider">{selectedEvent && selectedEvent.price > 0 ? "M-Pesa number" : "Phone Number"}</label>
                    <input
                      required
                      type="tel"
                      placeholder="+254 7XX XXX XXX"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="bg-red-600 text-white py-3.5 rounded-full font-bold text-sm hover:bg-red-700 transition mt-2 disabled:opacity-50 disabled:cursor-not-allowed">
                    {loading
                      ? selectedEvent && selectedEvent.price > 0 ? "Sending M-Pesa prompt..." : "Reserving..."
                      : selectedEvent && selectedEvent.price > 0
                        ? `Pay KES ${(selectedEvent.price * quantity).toLocaleString()} with M-Pesa`
                        : "Reserve Free Ticket"}
                  </button>
                </form>
                )}
                {payTest && selectedEvent && selectedEvent.price > 0 && !paying && (
                  <p className="text-xs text-gray-500 mt-3">Test mode: payments go to Safaricom&apos;s test system and no real money is taken.</p>
                )}
              </div>
            )}
          </div>

          {/* ORDER SUMMARY */}
          <div className="md:col-span-1">
            {selectedEvent ? (
              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 sticky top-24">
                <h3 className="text-gray-900 font-bold mb-4">Booking Summary</h3>
                <img
                  src={eventImage(selectedEvent.image_url, selectedEvent.tag)}
                    onError={onEventImageError(selectedEvent.tag)}
                  alt={selectedEvent.title}
                  className="w-full h-32 object-cover rounded-xl mb-4"
                />
                <h4 className="text-gray-900 font-semibold text-sm mb-1">{selectedEvent.title}</h4>
                <p className="text-gray-500 text-xs mb-0.5">{cleanEventDate(selectedEvent.date)}</p>
                <p className="text-gray-500 text-xs mb-4">{placeLabel(selectedEvent.location)}</p>
                <div className="border-t border-gray-200 pt-4 flex flex-col gap-2">
                  {isBookable(selectedEvent) ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-gray-500 text-xs">Quantity</span>
                        <span className="text-gray-900 text-xs font-medium">{quantity}</span>
                      </div>
                      <div className="flex justify-between pt-3 border-t border-gray-200 mt-1">
                        <span className="text-gray-900 text-sm font-bold">Total</span>
                        <span className="text-red-600 text-sm font-bold">{selectedEvent.price > 0 ? `KES ${(selectedEvent.price * quantity).toLocaleString()}` : "Free"}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-gray-500 text-xs">Price</span>
                        <span className="text-gray-900 text-xs font-medium">KES {selectedEvent.price.toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">Online sales coming soon.</p>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-center text-gray-500 text-sm">
                Select an event to see your booking summary
                <Link href="/events" className="block mt-3 text-red-600 text-xs hover:underline">Browse all events</Link>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

export default function TicketsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading...</p>
      </div>
    }>
      <TicketsPageContent />
    </Suspense>
  );
}
