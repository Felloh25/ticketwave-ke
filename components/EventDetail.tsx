"use client";
import { FiBell, FiCalendar, FiHeart, FiMapPin, FiSearch, FiStar, FiThumbsDown, FiUserCheck, FiUsers } from "react-icons/fi";
import { EventCard } from "@/components/EventCard";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { eventDateRange, eventImage, isExternalSource, onEventImageError, priceLabel, placeLabel } from "@/lib/event-display";
import { isEventUpcoming, sortByEventDate } from "@/lib/event-dates";
import { CITIES, inCity } from "@/lib/cities";
import { EXPERIENCE_COLUMNS, sameTown, type Experience } from "@/lib/experiences";
import { ExperienceCard } from "@/components/ExperienceCard";
import { Countdown } from "@/components/Countdown";
import { PlanButton } from "@/components/PlanButton";
import { whatsappShareUrl } from "@/lib/event-social";
import { FaWhatsapp } from "react-icons/fa";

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
  ticket_url: string | null;
  source: string | null;
};

type Review = {
  id: string;
  name: string;
  rating: number;
  comment: string;
  created_at: string;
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

function getVisitorId() {
  let id = localStorage.getItem("tw_visitor_id");
  if (!id) {
    id = "v_" + Math.random().toString(36).slice(2) + Date.now();
    localStorage.setItem("tw_visitor_id", id);
  }
  return id;
}

export type EventDetailData = Event;

export function EventDetail({ initialEvent }: { initialEvent: Event | null }) {
  const params = useParams();
  const [event, setEvent] = useState<Event | null>(initialEvent);
  const [similarEvents, setSimilarEvents] = useState<Event[]>([]);
  const [nearbyEvents, setNearbyEvents] = useState<Event[]>([]);
  const [nearbyThings, setNearbyThings] = useState<Experience[]>([]);
  const [townName, setTownName] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialEvent);
  const [copied, setCopied] = useState(false);

  const [counts, setCounts] = useState({ like: 0, dislike: 0, going: 0, remind: 0 });
  const [myReactions, setMyReactions] = useState<Set<string>>(new Set());

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewForm, setReviewForm] = useState({ name: "", rating: 5, comment: "" });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reservedCount, setReservedCount] = useState(0);

  useEffect(() => {
    async function fetchAll() {
      // Only approved events are public — pending/rejected ones stay hidden
      // even if someone guesses the ID.
      // The server already sent the event with the page; only look it up
      // here when it didn't (e.g. the page was opened some other way).
      let eventData: Event | null = initialEvent;
      if (!eventData) {
        const { data } = await supabase
          .from("events")
          .select("*")
          .eq("id", params.id)
          .eq("status", "approved")
          .maybeSingle();
        eventData = data;
        setEvent(eventData);
      }

      if (eventData) {
        const city = CITIES.find((c) => inCity(eventData.location, c));
        const [similarRes, townRes, thingsRes] = await Promise.all([
          supabase.from("events").select("*").eq("tag", eventData.tag).eq("status", "approved").neq("id", eventData.id).limit(40),
          city
            ? supabase.from("events").select("*").eq("status", "approved").neq("id", eventData.id).ilike("location", "%" + city.name + "%").limit(60)
            : Promise.resolve({ data: [] as Event[] }),
          supabase.from("experiences").select(EXPERIENCE_COLUMNS).eq("status", "approved"),
        ]);
        const upcoming = (list: Event[] | null) => sortByEventDate((list || []).filter((e) => isEventUpcoming(e)));
        const similar = upcoming(similarRes.data as Event[]).slice(0, 3);
        setSimilarEvents(similar);
        const shownIds = new Set(similar.map((e) => e.id));
        setNearbyEvents(upcoming(townRes.data as Event[]).filter((e) => !shownIds.has(e.id)).slice(0, 3));
        // Things to do in the same town: the town is named in the event's
        // location ("Dunga Hill Camp, Kisumu"), or both are in the same city.
        const things = ((thingsRes.data || []) as Experience[]).filter(
          (x) => sameTown(eventData.location, x.town) || (city && inCity(x.town, city))
        );
        things.sort((a, b) => Number(b.featured) - Number(a.featured));
        setNearbyThings(things.slice(0, 4));
        setTownName(city?.name || things[0]?.town || null);
      }

      const { data: reactionsData } = await supabase
        .from("event_reactions")
        .select("*")
        .eq("event_id", params.id);

      const newCounts = { like: 0, dislike: 0, going: 0, remind: 0 };
      const visitorId = getVisitorId();
      const mine = new Set<string>();
      (reactionsData || []).forEach((r: { reaction_type: string; visitor_id: string }) => {
        newCounts[r.reaction_type as keyof typeof newCounts]++;
        if (r.visitor_id === visitorId) mine.add(r.reaction_type);
      });
      setCounts(newCounts);
      setMyReactions(mine);

      const { data: reviewsData } = await supabase
        .from("event_reviews")
        .select("*")
        .eq("event_id", params.id)
        .order("created_at", { ascending: false });
      setReviews(reviewsData || []);

      try {
        const res = await fetch("/api/event-stats?ids=" + params.id);
        if (res.ok) {
          const json = await res.json();
          setReservedCount(Number(json.reserved?.[String(params.id)]) || 0);
        }
      } catch {}

      setLoading(false);
    }
    if (params.id) fetchAll();
  }, [params.id]);

  async function toggleReaction(type: string) {
    const visitorId = getVisitorId();
    const hasIt = myReactions.has(type);

    if (hasIt) {
      await supabase
        .from("event_reactions")
        .delete()
        .eq("event_id", params.id)
        .eq("visitor_id", visitorId)
        .eq("reaction_type", type);
      setMyReactions((prev) => {
        const next = new Set(prev);
        next.delete(type);
        return next;
      });
      setCounts((prev) => ({ ...prev, [type]: Math.max(0, prev[type as keyof typeof prev] - 1) }));
    } else {
      // like/dislike are mutually exclusive
      if (type === "like" && myReactions.has("dislike")) await toggleReaction("dislike");
      if (type === "dislike" && myReactions.has("like")) await toggleReaction("like");

      await supabase.from("event_reactions").insert([{
        event_id: params.id,
        visitor_id: visitorId,
        reaction_type: type,
      }]);
      setMyReactions((prev) => new Set(prev).add(type));
      setCounts((prev) => ({ ...prev, [type]: prev[type as keyof typeof prev] + 1 }));
    }
  }

  async function handleShare() {
    if (!event) return;
    const shareUrl = window.location.href;
    const shareText = "Check out " + event.title + " on " + eventDateRange(event.date, event.end_date) + " at " + event.location + " — book your ticket on TicketWave KE!";
    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, text: shareText, url: shareUrl });
      } catch (err) {}
    } else {
      navigator.clipboard.writeText(shareText + " " + shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewForm.name || !reviewForm.comment) return;
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: Number(params.id), ...reviewForm }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.review) {
        setReviews([data.review, ...reviews]);
        setReviewForm({ name: "", rating: 5, comment: "" });
      } else {
        alert(data.error || "Couldn't post your review. Please try again.");
      }
    } catch {
      alert("Couldn't post your review. Please try again.");
    }
    setSubmittingReview(false);
  }

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center text-center px-6">
        <FiSearch className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
        <h1 className="text-gray-900 font-bold text-xl mb-2">Event not found</h1>
        <p className="text-gray-500 text-sm mb-6">This event may have been removed or does not exist.</p>
        <Link href="/events" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
          Browse All Events
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">

      <div className="px-6 pt-6 max-w-4xl mx-auto">
        <Link href="/events" className="text-gray-500 text-sm hover:text-gray-900 transition inline-flex items-center gap-1">
          ← Back to Events
        </Link>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-6">

        {/* POSTER */}
        <div className="relative h-72 md:h-96 rounded-3xl overflow-hidden mb-6">
          <img src={eventImage(event.image_url, event.tag)}
                    onError={onEventImageError(event.tag)} alt={event.title} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
          <span className={"absolute top-4 left-4 text-xs font-bold px-3 py-1.5 rounded-full " + (tagColors[event.tag] || "bg-gray-400 text-black")}>
            {event.tag}
          </span>
          <span className="absolute top-4 right-4 text-sm font-bold bg-white/90 backdrop-blur-sm text-red-600 px-4 py-2 rounded-full border border-red-600/30">
            {priceLabel(event, "Free Entry")}
          </span>
        </div>

        {/* TITLE */}
        <h1 className="text-2xl md:text-4xl font-bold text-gray-900 mb-4 leading-snug">
          {event.title}
        </h1>

        <div className="flex flex-wrap gap-4 mb-6">
          <div className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-full px-4 py-2">
            <FiCalendar className="shrink-0 mt-0.5" aria-hidden="true" /><span>{eventDateRange(event.date, event.end_date)}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-full px-4 py-2">
            <FiMapPin className="shrink-0 mt-0.5" aria-hidden="true" /><span>{placeLabel(event.location)}</span>
          </div>
          {counts.going + reservedCount > 0 && (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-full px-4 py-2 font-medium">
              <FiUsers className="shrink-0 mt-0.5" aria-hidden="true" /><span>{counts.going + reservedCount} {counts.going + reservedCount === 1 ? "person" : "people"} going</span>
            </div>
          )}
          {avgRating && (
            <div className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-full px-4 py-2">
              <FiStar className="shrink-0 mt-0.5" aria-hidden="true" /><span>{avgRating} ({reviews.length} reviews)</span>
            </div>
          )}
        </div>

        <Countdown date={event.date} endDate={event.end_date} />

        {/* REACTIONS */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => toggleReaction("like")}
            className={"flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition " +
              (myReactions.has("like") ? "bg-red-600 text-white border-red-600" : "border-gray-200 text-gray-600 hover:border-red-600/40 hover:text-red-600")}>
            <FiHeart className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Save <span className="opacity-70">{counts.like}</span>
          </button>
          <button
            onClick={() => toggleReaction("dislike")}
            className={"flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition " +
              (myReactions.has("dislike") ? "bg-rose-600 text-[#fff] border-rose-600" : "border-gray-200 text-gray-600 hover:border-rose-400/40 hover:text-rose-400")}>
            <FiThumbsDown className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Dislike <span className="opacity-70">{counts.dislike}</span>
          </button>
          <button
            onClick={() => toggleReaction("going")}
            className={"flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition " +
              (myReactions.has("going") ? "bg-green-600 text-white border-green-600" : "border-gray-200 text-gray-600 hover:border-green-600/40 hover:text-green-700")}>
            <FiUserCheck className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Going <span className="opacity-70">{counts.going}</span>
          </button>
          <button
            onClick={() => toggleReaction("remind")}
            className={"flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition " +
              (myReactions.has("remind") ? "bg-blue-600 text-[#fff] border-blue-600" : "border-gray-200 text-gray-600 hover:border-blue-400/40 hover:text-blue-400")}>
            <FiBell className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />Remind Me <span className="opacity-70">{counts.remind}</span>
          </button>
        </div>

        {/* DESCRIPTION */}
        {event.description && (
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 mb-6">
            <h2 className="text-gray-900 font-bold text-sm mb-3 uppercase tracking-wider">About this event</h2>
            <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-line">
              {event.description}
            </p>
          </div>
        )}

        {/* LOCATION MAP */}
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 mb-6">
          <h2 className="text-gray-900 font-bold text-sm mb-3 uppercase tracking-wider">Location</h2>
          <p className="text-gray-600 text-sm mb-3">{placeLabel(event.location)}</p>
          
          <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(event.location)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs text-red-600 border border-red-600/30 px-4 py-2 rounded-full hover:bg-red-600/10 transition">
            <FiMapPin className="inline -mt-0.5 mr-1 w-4 h-4" aria-hidden="true" />View on Google Maps
          </a>
        </div>

        {/* ACTIONS */}
        <div className="flex flex-col md:flex-row gap-3 mb-10">
          
          {event.ticket_url && /^https?:\/\//i.test(event.ticket_url) ? (
            <a
              href={event.ticket_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center bg-red-600 text-white py-4 rounded-full font-bold text-sm hover:bg-red-700 hover:scale-105 transition-all shadow-lg shadow-red-600/20">
              Get Ticket from Organiser ↗
            </a>
          ) : isExternalSource(event.source) ? (
            <span className="flex-1 text-center border border-gray-200 text-gray-500 py-4 rounded-full text-sm">
              Tickets sold by the organiser
            </span>
          ) : event.price === 0 ? (
            <Link
              href={"/tickets?id=" + event.id}
              className="flex-1 text-center bg-red-600 text-white py-4 rounded-full font-bold text-sm hover:bg-red-700 hover:scale-105 transition-all shadow-lg shadow-red-600/20">
              Reserve Free Ticket
            </Link>
          ) : (
            <span className="flex-1 text-center border border-gray-200 text-gray-600 py-4 rounded-full text-sm">
              KES {event.price.toLocaleString()} · Online sales coming soon
            </span>
          )}
          <PlanButton eventId={event.id} className="px-8 py-4 text-sm" />
          <a
            href={whatsappShareUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 bg-green-600 text-white px-8 py-4 rounded-full text-sm font-semibold hover:bg-green-700 transition">
            <FaWhatsapp className="text-lg" /> Share on WhatsApp
          </a>
          <button
            onClick={handleShare}
            className="border border-gray-200 text-gray-900 px-8 py-4 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
            {copied ? "Copied!" : "Share Event"}
          </button>
        </div>
        <p className="-mt-7 mb-10 text-xs text-gray-500">
          Organising this event?{" "}
          <Link href={"/promote?event=" + event.id} className="text-red-600 hover:underline font-semibold">Feature it at the top of TicketWave</Link>
        </p>

        {/* MAKE A DAY OF IT */}
        {(nearbyThings.length > 0 || nearbyEvents.length > 0) && (
          <div className="mb-10 border border-gray-200 rounded-3xl p-5 md:p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-red-600 mb-1">Make a day of it</p>
            <h2 className="text-gray-900 font-bold text-lg mb-5">More to do{townName ? " in " + townName : " nearby"}</h2>
            {nearbyThings.length > 0 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                  {nearbyThings.map((x) => <ExperienceCard key={x.id} exp={x} />)}
                </div>
                <Link href="/experiences" className="inline-block text-sm text-red-600 hover:text-red-700 mb-6">All things to do →</Link>
              </>
            )}
            {nearbyEvents.length > 0 && (
              <>
                <h3 className="text-gray-900 font-semibold text-sm mb-3">Also happening{townName ? " in " + townName : ""}</h3>
                <div className="flex flex-col gap-2">
                  {nearbyEvents.map((ne) => (
                    <Link key={ne.id} href={"/events/" + ne.id}
                      className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl p-2 hover:border-red-600/40 transition">
                      <img src={eventImage(ne.image_url, ne.tag)} onError={onEventImageError(ne.tag)} alt={ne.title}
                        className="w-16 h-12 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{ne.title}</p>
                        <p className="text-xs text-gray-500 truncate">{eventDateRange(ne.date, ne.end_date)} · {placeLabel(ne.location)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* REVIEWS SECTION */}
        <div className="mb-10">
          <h2 className="text-gray-900 font-bold text-lg mb-4">
            Reviews {reviews.length > 0 && "(" + reviews.length + ")"}
          </h2>

          {/* Review form */}
          <form onSubmit={handleReviewSubmit} className="bg-gray-50 border border-gray-200 rounded-2xl p-5 mb-5 flex flex-col gap-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                required
                type="text"
                placeholder="Your name"
                value={reviewForm.name}
                onChange={(e) => setReviewForm({ ...reviewForm, name: e.target.value })}
                className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-red-600/50 transition"
              />
              <select
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: parseInt(e.target.value) })}
                className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 text-sm focus:outline-none focus:border-red-600/50 transition">
                <option value={5}>5 stars — Excellent</option>
                <option value={4}>4 stars — Good</option>
                <option value={3}>3 stars — Average</option>
                <option value={2}>2 stars — Poor</option>
                <option value={1}>1 star — Bad</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              placeholder="Share your thoughts about this event..."
              value={reviewForm.comment}
              onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
              className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-red-600/50 transition resize-none"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="self-start bg-red-600 text-white px-6 py-2.5 rounded-full text-sm font-bold hover:bg-red-700 transition disabled:opacity-50">
              {submittingReview ? "Posting..." : "Post Review"}
            </button>
          </form>

          {/* Reviews list */}
          {reviews.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">No reviews yet. Be the first to share your thoughts!</p>
          ) : (
            <div className="flex flex-col gap-3">
              {reviews.map((review) => (
                <div key={review.id} className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-900 font-medium text-sm">{review.name}</span>
                    <span className="text-yellow-400 text-xs">{"★".repeat(review.rating)}</span>
                  </div>
                  <p className="text-gray-600 text-sm leading-relaxed">{review.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SIMILAR EVENTS */}
        {similarEvents.length > 0 && (
          <div>
            <h2 className="text-gray-900 font-bold text-lg mb-4">More {event.tag} events</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {similarEvents.map((se) => (
                <EventCard key={se.id} event={se} compact />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}