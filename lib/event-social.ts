"use client";
// Likes ("saved" events), "going" counts and WhatsApp sharing for event cards.
// Likes use the existing `event_reactions` table, keyed by an anonymous
// visitor id stored in the browser (same as the event details page).

import { useCallback, useEffect, useState } from "react";
import { siteUrl } from "@/lib/ticket-code";
import { supabase } from "@/lib/supabase";
import { cleanEventDate } from "@/lib/event-display";

export function getVisitorId(): string {
  try {
    let id = localStorage.getItem("tw_visitor_id");
    if (!id) {
      id = "v_" + Math.random().toString(36).slice(2) + Date.now();
      localStorage.setItem("tw_visitor_id", id);
    }
    return id;
  } catch {
    return "v_anonymous";
  }
}

type Stats = { likes: number; going: number };

export function useEventSocial(eventIds: (string | number)[]) {
  const key = eventIds.map(String).sort().join(",");
  const [stats, setStats] = useState<Record<string, Stats>>({});
  const [liked, setLiked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const ids = key.split(",");
    (async () => {
      const visitorId = getVisitorId();
      const next: Record<string, Stats> = {};
      ids.forEach((id) => (next[id] = { likes: 0, going: 0 }));
      const mine = new Set<string>();

      const [{ data: reactions }, reservedRes] = await Promise.all([
        supabase
          .from("event_reactions")
          .select("event_id, reaction_type, visitor_id")
          .in("event_id", ids)
          .in("reaction_type", ["like", "going"]),
        fetch("/api/event-stats?ids=" + ids.join(",")).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      (reactions || []).forEach((r: { event_id: string | number; reaction_type: string; visitor_id: string }) => {
        const id = String(r.event_id);
        if (!next[id]) return;
        if (r.reaction_type === "like") {
          next[id].likes++;
          if (r.visitor_id === visitorId) mine.add(id);
        } else {
          next[id].going++;
        }
      });
      const reserved: Record<string, number> = reservedRes?.reserved || {};
      Object.entries(reserved).forEach(([id, n]) => {
        if (next[id]) next[id].going += Number(n) || 0;
      });

      if (!cancelled) {
        setStats(next);
        setLiked(mine);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  const toggleLike = useCallback(
    async (eventId: string | number) => {
      const id = String(eventId);
      const visitorId = getVisitorId();
      const isLiked = liked.has(id);
      // Update the screen straight away, then save.
      setLiked((prev) => {
        const s = new Set(prev);
        if (isLiked) s.delete(id);
        else s.add(id);
        return s;
      });
      setStats((prev) => ({
        ...prev,
        [id]: { ...(prev[id] || { likes: 0, going: 0 }), likes: Math.max(0, (prev[id]?.likes || 0) + (isLiked ? -1 : 1)) },
      }));
      if (isLiked) {
        await supabase.from("event_reactions").delete()
          .eq("event_id", id).eq("visitor_id", visitorId).eq("reaction_type", "like");
      } else {
        await supabase.from("event_reactions").insert([{ event_id: id, visitor_id: visitorId, reaction_type: "like" }]);
      }
    },
    [liked]
  );

  return { stats, liked, toggleLike };
}

type ShareableEvent = { id: string | number; title: string; date: string; location: string };

export function whatsappShareUrl(event: ShareableEvent): string {
  // Always the main address, so the server and browser build the same link.
  const origin = siteUrl();
  const text =
    `${event.title}\n📅 ${cleanEventDate(event.date)}\n📍 ${event.location}\n\n` +
    `See details on TicketWave KE: ${origin}/events/${event.id}`;
  return "https://wa.me/?text=" + encodeURIComponent(text);
}
