"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { cleanEventDate, eventImage, onEventImageError } from "@/lib/event-display";

type Event = {
  id: number;
  title: string;
  date: string;
  location: string;
  price: number;
  tag: string;
  status: string;
  image_url: string;
  source?: string | null;
  created_at: string;
};

type Order = {
  id: string;
  event_title: string;
  ticket_type: string;
  quantity: number;
  total: number;
  name: string;
  email: string;
  phone: string;
  payment_method: string;
  payment_status: string | null;
  created_at: string;
};

type PlannerApplication = {
  id: string;
  name: string;
  email: string;
  phone: string;
  event_name: string;
  event_type: string;
  event_date: string;
  event_location: string;
  event_price: number;
  expected_attendance: number;
  description: string;
  event_image: string;
  message: string;
  status: string;
  created_at: string;
};

type ContactMessage = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
};

const fallbackImages: Record<string, string[]> = {
  Music: [
    "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=600&q=80",
    "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600&q=80",
    "https://images.unsplash.com/photo-1571266028243-d220c6a7f2be?w=600&q=80",
  ],
  Tech: [
    "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=600&q=80",
    "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=600&q=80",
    "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=600&q=80",
  ],
  Food: [
    "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&q=80",
    "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&q=80",
    "https://images.unsplash.com/photo-1555244162-803834f70033?w=600&q=80",
  ],
  Sports: [
    "https://images.unsplash.com/photo-1513593771513-7b58b6c4af38?w=600&q=80",
    "https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?w=600&q=80",
    "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=600&q=80",
  ],
  Comedy: [
    "https://images.unsplash.com/photo-1527224538127-2104bb71c51b?w=600&q=80",
    "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?w=600&q=80",
  ],
  Art: [
    "https://images.unsplash.com/photo-1531243269054-5ebf6f34081e?w=600&q=80",
    "https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?w=600&q=80",
  ],
  Networking: [
    "https://images.unsplash.com/photo-1540317580384-e5d43616b9aa?w=600&q=80",
    "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=600&q=80",
  ],
};

// The planner form uses longer labels ("Music & Concert") than the tags the
// rest of the site filters and colours by ("Music").
function plannerTypeToTag(type: string): string {
  const t = (type || "").toLowerCase();
  if (t.startsWith("music")) return "Music";
  if (t.startsWith("tech")) return "Tech";
  if (t.startsWith("food")) return "Food";
  if (t.startsWith("sports")) return "Sports";
  if (t.startsWith("art")) return "Art";
  if (t.startsWith("comedy")) return "Comedy";
  if (t.startsWith("education")) return "Education";
  if (t.startsWith("family")) return "Family";
  if (t.startsWith("travel")) return "Travel";
  if (t.startsWith("movie") || t.includes("film")) return "Movies";
  return "Networking";
}

// Planner dates arrive as "2026-12-20T18:00" (datetime-local). Convert to the
// "Sun, Dec 20 - 6:00 PM" style the scraper uses, which the events filters
// and the cleanup cron know how to parse.
function formatPlannerDate(value: string): string {
  const d = new Date(value);
  if (!value || isNaN(d.getTime())) return value;
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "2-digit" });
  if (!value.includes("T")) return day;
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${day} - ${time}`;
}

function getFallbackImage(tag: string): string {
  const options = fallbackImages[tag] || fallbackImages["Networking"];
  return options[Math.floor(Math.random() * options.length)];
}

function orderStatusBadge(status: string | null) {
  if (status === "failed") {
    return <span className="text-xs bg-red-400/20 text-red-400 px-2 py-0.5 rounded-full">failed</span>;
  }
  if (status === "pending") {
    return <span className="text-xs bg-yellow-400/20 text-yellow-400 px-2 py-0.5 rounded-full">pending</span>;
  }
  return <span className="text-xs bg-red-600/20 text-red-600 px-2 py-0.5 rounded-full">confirmed</span>;
}

// Access control: proxy.ts only lets logged-in users with
// app_metadata.role === "admin" reach this page.
export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("events");
  const [missingOnly, setMissingOnly] = useState(false);
  const [brokenImgs, setBrokenImgs] = useState<Set<number>>(new Set());
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [applications, setApplications] = useState<PlannerApplication[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    const [eventsRes, ordersRes, appsRes, msgsRes] = await Promise.all([
      supabase.from("events").select("*").order("created_at", { ascending: false }),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("planner_applications").select("*").order("created_at", { ascending: false }),
      supabase.from("contact_messages").select("*").order("created_at", { ascending: false }),
    ]);
    setEvents(eventsRes.data || []);
    setOrders(ordersRes.data || []);
    setApplications(appsRes.data || []);
    setMessages(msgsRes.data || []);
    setLoading(false);
  }

  async function updateEventStatus(id: number, status: string) {
    await supabase.from("events").update({ status }).eq("id", id);
    fetchAll();
  }

  async function updateApplicationStatus(id: string, status: string) {
    await supabase.from("planner_applications").update({ status }).eq("id", id);

    if (status === "approved") {
      const app = applications.find((a) => a.id === id);
      if (app) {
        const { data: existing } = await supabase
          .from("events")
          .select("id")
          .eq("title", app.event_name)
          .eq("status", "approved");

        if (existing && existing.length > 0) {
          alert("An event with this title already exists and is approved. Skipping duplicate creation.");
        } else {
          const tag = plannerTypeToTag(app.event_type);
          const { error } = await supabase.from("events").insert([{
            title: app.event_name,
            description: app.description,
            date: formatPlannerDate(app.event_date),
            location: app.event_location,
            price: app.event_price || 0,
            tag,
            image_url: app.event_image || getFallbackImage(tag),
            status: "approved",
          }]);
          if (error) {
            alert("Application approved, but publishing the event failed: " + error.message);
          }
        }
      }
    }
    fetchAll();
  }

  // An event "needs a poster" when it has none, uses a profile picture, the
  // picture is still linked to another site, or it fails to load.
  const storagePrefix = (process.env.NEXT_PUBLIC_SUPABASE_URL || "") + "/storage/v1/object/public/";
  const needsPoster = (e: Event) =>
    !e.image_url || /googleusercontent\.com\/a\//.test(e.image_url) || !e.image_url.startsWith(storagePrefix) || brokenImgs.has(e.id);

  async function uploadPoster(id: number, file: File | undefined) {
    if (!file) return;
    setUploadingId(id);
    const fd = new FormData();
    fd.append("id", String(id));
    fd.append("image", file);
    try {
      const res = await fetch("/api/admin/event-poster", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) alert(json.error || "Upload failed");
      else {
        setEvents((list) => list.map((e) => (e.id === id ? { ...e, image_url: json.image_url } : e)));
        setBrokenImgs((b) => { const n = new Set(b); n.delete(id); return n; });
      }
    } catch {
      alert("No connection");
    }
    setUploadingId(null);
  }

  async function deleteEvent(id: number) {
    if (confirm("Are you sure you want to delete this event?")) {
      await supabase.from("events").delete().eq("id", id);
      fetchAll();
    }
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const tabs = [
    { id: "events", label: "Events", count: events.length },
    { id: "orders", label: "Orders", count: orders.length },
    { id: "applications", label: "Applications", count: applications.length },
    { id: "messages", label: "Messages", count: messages.length },
  ];

  const confirmedOrders = orders.filter((o) => (o.payment_status ?? "completed") === "completed");
  const ticketsBooked = confirmedOrders.reduce((sum, o) => sum + (o.quantity || 0), 0);
  const unconfirmedOrders = orders.length - confirmedOrders.length;
  const pendingEvents = events.filter((e) => e.status === "pending").length;
  const pendingApps = applications.filter((a) => a.status === "pending").length;

  return (
    <div className="min-h-screen bg-white">

      <div className="border-b border-gray-200 px-6 py-5 flex items-center justify-between">
        <div>
          <h1 className="text-gray-900 font-bold text-xl">Admin Dashboard</h1>
          <p className="text-gray-500 text-xs mt-0.5">TicketWave KE — Management Panel</p>
        </div>
        <div className="flex items-center gap-2">
        <Link
          href="/admin/broadcast"
          className="text-xs border border-gray-300 text-gray-700 font-bold px-4 py-2 rounded-full hover:bg-gray-50 transition">
          Weekly post
        </Link>
        <Link
          href="/admin/subscribers"
          className="text-xs border border-gray-300 text-gray-700 font-bold px-4 py-2 rounded-full hover:bg-gray-50 transition">
          Subscribers
        </Link>
        <Link
          href="/admin/experiences"
          className="text-xs border border-gray-300 text-gray-700 font-bold px-4 py-2 rounded-full hover:bg-gray-50 transition">
          Experiences
        </Link>
        <Link
          href="/admin/promotions"
          className="text-xs border border-gray-300 text-gray-700 font-bold px-4 py-2 rounded-full hover:bg-gray-50 transition">
          Featured listings
        </Link>
        <Link
          href="/admin/payments"
          className="text-xs border border-gray-300 text-gray-700 font-bold px-4 py-2 rounded-full hover:bg-gray-50 transition">
          M-Pesa payments
        </Link>
        <Link
          href="/admin/clubs"
          className="text-xs border border-gray-300 text-gray-700 font-bold px-4 py-2 rounded-full hover:bg-gray-50 transition">
          Clubs
        </Link>
        <Link
          href="/admin/duplicates"
          className="text-xs border border-gray-300 text-gray-700 font-bold px-4 py-2 rounded-full hover:bg-gray-50 transition">
          Find duplicates
        </Link>
        <Link
          href="/admin/checkin"
          className="text-xs bg-red-600 text-white font-bold px-4 py-2 rounded-full hover:bg-red-700 transition">
          Check-in tickets
        </Link>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            window.location.href = "/";
          }}
          className="text-xs text-gray-500 border border-gray-200 px-4 py-2 rounded-full hover:border-gray-300 transition">
          Logout
        </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
            <p className="text-gray-500 text-xs mb-1">Total Events</p>
            <p className="text-2xl font-bold text-gray-900">{events.length}</p>
            {pendingEvents > 0 && (
              <p className="text-xs text-yellow-400 mt-1">{pendingEvents} pending review</p>
            )}
          </div>
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
            <p className="text-gray-500 text-xs mb-1">Total Orders</p>
            <p className="text-2xl font-bold text-gray-900">{orders.length}</p>
            {unconfirmedOrders > 0 ? (
              <p className="text-xs text-yellow-400 mt-1">{unconfirmedOrders} pending / failed</p>
            ) : (
              <p className="text-xs text-red-600 mt-1">All confirmed</p>
            )}
          </div>
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
            <p className="text-gray-500 text-xs mb-1">Tickets Booked</p>
            <p className="text-2xl font-bold text-red-600">{ticketsBooked}</p>
            <p className="text-xs text-gray-500 mt-1">Confirmed orders only</p>
          </div>
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
            <p className="text-gray-500 text-xs mb-1">Applications</p>
            <p className="text-2xl font-bold text-gray-900">{applications.length}</p>
            {pendingApps > 0 && (
              <p className="text-xs text-yellow-400 mt-1">{pendingApps} pending review</p>
            )}
          </div>
        </div>

        <div className="flex gap-2 mb-6 flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={"px-5 py-2 rounded-full text-sm font-medium transition flex items-center gap-2 " +
                (activeTab === tab.id
                  ? "bg-red-600 text-white"
                  : "border border-gray-200 text-gray-600 hover:text-gray-900")}>
              {tab.label}
              <span className={"text-xs px-1.5 py-0.5 rounded-full " +
                (activeTab === tab.id ? "bg-black/20" : "bg-gray-100")}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {loading && (
          <div className="text-center py-24">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-500 text-sm">Loading data...</p>
          </div>
        )}

        {!loading && activeTab === "events" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h2 className="text-gray-900 font-bold">All Events</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMissingOnly((v) => !v)}
                  className={"text-xs font-bold px-3 py-1.5 rounded-full border transition " +
                    (missingOnly ? "bg-red-600 text-white border-red-600" : "border-gray-300 text-gray-700 hover:bg-gray-50")}>
                  Missing poster ({events.filter((e) => e.status === "approved" && needsPoster(e)).length})
                </button>
                <span className="text-gray-500 text-xs">{events.length} total</span>
              </div>
            </div>
            {missingOnly && (
              <p className="text-xs text-gray-500 -mt-2">
                Live events without their own poster saved on TicketWave. The daily scraper tries to fix these itself; for the rest, tap <b>Add poster</b> and upload the flyer.
              </p>
            )}
            {events.length === 0 && (
              <div className="text-center py-16 text-gray-500 text-sm">No events yet</div>
            )}
            {(missingOnly ? events.filter((e) => e.status === "approved" && needsPoster(e)) : events).map((event) => (
              <div key={event.id} className="bg-gray-50 border border-gray-200 rounded-2xl p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  {event.image_url && (
                    <img
                      src={eventImage(event.image_url, event.tag)}
                      onError={(ev) => {
                        setBrokenImgs((b) => (b.has(event.id) ? b : new Set(b).add(event.id)));
                        onEventImageError(event.tag)(ev);
                      }}
                      alt={event.title}
                      className="w-16 h-14 object-cover rounded-xl flex-shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={"text-xs px-2 py-0.5 rounded-full font-medium " +
                        (event.status === "approved" ? "bg-red-600/20 text-red-600" :
                        event.status === "rejected" ? "bg-red-400/20 text-red-400" :
                        "bg-yellow-400/20 text-yellow-400")}>
                        {event.status}
                      </span>
                      <span className="text-gray-500 text-xs">{event.tag}</span>
                      {event.source === "community" && (
                        <a href={event.image_url} target="_blank" rel="noopener noreferrer" className="text-xs bg-green-600/15 text-green-700 px-2 py-0.5 rounded-full hover:underline">
                          Shared poster — view
                        </a>
                      )}
                    </div>
                    <h3 className="text-gray-900 font-semibold text-sm truncate">{event.title}</h3>
                    <p className="text-gray-500 text-xs mt-0.5">{cleanEventDate(event.date)} · {event.location}</p>
                    <p className="text-red-600 text-xs mt-0.5 font-medium">
                      {event.price === 0 ? "Free" : "KES " + event.price.toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <label className={"text-xs border px-3 py-1.5 rounded-full cursor-pointer transition " +
                    (needsPoster(event) ? "border-red-600/50 text-red-600 hover:bg-red-600/10" : "border-gray-200 text-gray-500 hover:text-gray-900")}>
                    {uploadingId === event.id ? "Uploading…" : needsPoster(event) ? "Add poster" : "Change"}
                    <input type="file" accept="image/*" className="hidden" disabled={uploadingId !== null}
                      onChange={(e) => { uploadPoster(event.id, e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                  {event.status !== "approved" && (
                    <button
                      onClick={() => updateEventStatus(event.id, "approved")}
                      className="text-xs bg-red-600 text-white px-3 py-1.5 rounded-full font-bold hover:bg-red-700 transition">
                      Approve
                    </button>
                  )}
                  {event.status !== "rejected" && (
                    <button
                      onClick={() => updateEventStatus(event.id, "rejected")}
                      className="text-xs border border-red-400/30 text-red-400 px-3 py-1.5 rounded-full hover:bg-red-400/10 transition">
                      Reject
                    </button>
                  )}
                  <button
                    onClick={() => deleteEvent(event.id)}
                    className="text-xs border border-gray-200 text-gray-500 px-3 py-1.5 rounded-full hover:border-red-400/30 hover:text-red-400 transition">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && activeTab === "orders" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-gray-900 font-bold">All Orders</h2>
              <span className="text-gray-500 text-xs">{orders.length} total</span>
            </div>
            {orders.length === 0 && (
              <div className="text-center py-16 text-gray-500 text-sm">No orders yet</div>
            )}
            {orders.map((order) => (
              <div key={order.id} className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-gray-900 font-semibold text-sm mb-1">{order.event_title}</h3>
                    <p className="text-gray-500 text-xs mb-0.5">
                      {order.name} · {order.email} · {order.phone}
                    </p>
                    <p className="text-gray-500 text-xs mb-0.5">
                      {order.ticket_type} x{order.quantity} · via {order.payment_method}
                    </p>
                    <p className="text-xs text-gray-400">{formatDate(order.created_at)}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-red-600 font-bold text-sm">
                      {order.total === 0 ? "Free" : "KES " + order.total.toLocaleString()}
                    </p>
                    {orderStatusBadge(order.payment_status)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && activeTab === "applications" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-gray-900 font-bold">Planner Applications</h2>
              <span className="text-gray-500 text-xs">{applications.length} total</span>
            </div>
            {applications.length === 0 && (
              <div className="text-center py-16 text-gray-500 text-sm">No applications yet</div>
            )}
            {applications.map((app) => (
              <div key={app.id} className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={"text-xs px-2 py-0.5 rounded-full font-medium " +
                        (app.status === "approved" ? "bg-red-600/20 text-red-600" :
                        app.status === "rejected" ? "bg-red-400/20 text-red-400" :
                        "bg-yellow-400/20 text-yellow-400")}>
                        {app.status}
                      </span>
                      <span className="text-gray-500 text-xs">{app.event_type}</span>
                    </div>
                    <div className="flex gap-4 items-start">
                      {app.event_image && (
                        <img
                          src={app.event_image}
                          alt={app.event_name}
                          className="w-20 h-16 object-cover rounded-xl flex-shrink-0"
                        />
                      )}
                      <div>
                        <h3 className="text-gray-900 font-semibold text-sm mb-1">{app.event_name}</h3>
                        <p className="text-gray-500 text-xs mb-0.5">
                          {app.name} · {app.email} · {app.phone}
                        </p>
                        <p className="text-gray-500 text-xs mb-0.5">
                          {app.event_date} · {app.event_location}
                        </p>
                        <p className="text-gray-500 text-xs mb-0.5">
                          {app.event_price === 0 ? "Free" : "KES " + app.event_price?.toLocaleString()} · {app.expected_attendance} expected attendees
                        </p>
                        <p className="text-gray-600 text-xs mt-2 leading-relaxed">{app.description}</p>
                        <p className="text-gray-600 text-xs mt-1 leading-relaxed">{app.message}</p>
                        <p className="text-xs text-gray-400 mt-2">{formatDate(app.created_at)}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 flex-shrink-0">
                    {app.status !== "approved" && (
                      <button
                        onClick={() => updateApplicationStatus(app.id, "approved")}
                        className="text-xs bg-red-600 text-white px-3 py-1.5 rounded-full font-bold hover:bg-red-700 transition">
                        Approve
                      </button>
                    )}
                    {app.status !== "rejected" && (
                      <button
                        onClick={() => updateApplicationStatus(app.id, "rejected")}
                        className="text-xs border border-red-400/30 text-red-400 px-3 py-1.5 rounded-full hover:bg-red-400/10 transition">
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && activeTab === "messages" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-gray-900 font-bold">Contact Messages</h2>
              <span className="text-gray-500 text-xs">{messages.length} total</span>
            </div>
            {messages.length === 0 && (
              <div className="text-center py-16 text-gray-500 text-sm">No messages yet</div>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <h3 className="text-gray-900 font-semibold text-sm">{msg.name}</h3>
                    <p className="text-gray-500 text-xs">{msg.email}</p>
                  </div>
                  <span className="text-xs bg-green-600/20 text-green-700 px-2 py-0.5 rounded-full flex-shrink-0">
                    {msg.subject}
                  </span>
                </div>
                <p className="text-gray-600 text-sm leading-relaxed">{msg.message}</p>
                <p className="text-xs text-gray-400 mt-3">{formatDate(msg.created_at)}</p>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}