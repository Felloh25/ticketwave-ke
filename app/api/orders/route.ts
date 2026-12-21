import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { sendTicketEmail } from "@/lib/ticket-email";
import { cleanEventDate, isExternalSource } from "@/lib/event-display";
import { clientIp, isBot, rateLimited } from "@/lib/guard";

// Creates a booking for a FREE event. Everything that matters (which event,
// whether it's free, whether it can be booked here) is checked on the server
// against the database — nothing price-related is trusted from the browser.
//
// Paid bookings are switched off until payments are integrated
// (see payments-disabled/README.md).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Spam trap and limits: each booking sends an email from our domain, so a
  // bot must not be able to book over and over or email strangers.
  if (isBot(body)) return NextResponse.json({ success: true, emailSent: false, ticketCode: null });
  if (rateLimited("order-ip:" + clientIp(request), 8)) {
    return NextResponse.json({ error: "Too many bookings from here — please try again in an hour." }, { status: 429 });
  }

  const eventId = Number(body.eventId);
  const quantity = Number(body.quantity);
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const phone = String(body.phone ?? "").trim();

  if (!Number.isInteger(eventId) || eventId <= 0) {
    return NextResponse.json({ error: "Please choose an event." }, { status: 400 });
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    return NextResponse.json({ error: "You can book between 1 and 10 tickets." }, { status: 400 });
  }
  if (!name || name.length > 100) {
    return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (!phone || phone.length > 30) {
    return NextResponse.json({ error: "Please enter your phone number." }, { status: 400 });
  }

  if (rateLimited("order-email:" + email, 5)) {
    return NextResponse.json({ error: "Too many bookings for this email — please try again in an hour." }, { status: 429 });
  }

  try {
    const supabase = getSupabaseAdmin();

    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id, title, date, location, price, status, source, ticket_url")
      .eq("id", eventId)
      .single();

    if (eventError || !event || event.status !== "approved") {
      return NextResponse.json({ error: "This event is not available." }, { status: 404 });
    }
    if (isExternalSource(event.source) || event.ticket_url) {
      return NextResponse.json(
        { error: "Tickets for this event are sold by the organiser on their own site." },
        { status: 400 }
      );
    }
    if (Number(event.price) !== 0) {
      return NextResponse.json(
        { error: "Online ticket sales for paid events are coming soon." },
        { status: 400 }
      );
    }

    // At most 10 tickets per email for one event, across all bookings.
    const { data: earlier } = await supabase.from("orders").select("quantity").eq("event_id", event.id).eq("email", email);
    const already = (earlier || []).reduce((n, o) => n + (Number(o.quantity) || 0), 0);
    if (already + quantity > 10) {
      return NextResponse.json(
        { error: already >= 10 ? "You already have 10 tickets for this event. See My Tickets." : `You can book ${10 - already} more ticket${10 - already === 1 ? "" : "s"} for this event.` },
        { status: 400 }
      );
    }

    const { data: order, error: insertError } = await supabase.from("orders").insert([{
      event_id: event.id,
      event_title: event.title,
      ticket_type: "Free",
      quantity,
      total: 0,
      name,
      email,
      phone,
      payment_method: "free",
      payment_status: "completed",
    }]).select("id, ticket_code").single();

    if (insertError) {
      console.error("Failed to save order:", insertError);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }

    const emailSent = await sendTicketEmail({
      email,
      name,
      eventTitle: event.title,
      eventDate: cleanEventDate(event.date),
      eventLocation: event.location,
      quantity,
      total: 0,
      ticketType: "Free",
      ticketCode: order?.ticket_code ?? null,
    });

    return NextResponse.json({ success: true, emailSent, ticketCode: order?.ticket_code ?? null });
  } catch (err) {
    console.error("orders route error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
