// Server only. Sends the Thursday email to everyone on the list (or a test
// copy to one address) through Resend's batch API.
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { siteUrl } from "@/lib/ticket-code";
import { weekendDays } from "@/lib/weekend";
import { buildWeeklyEmail, cityByName, WEEKLY_EVENT_COLUMNS, type WeeklyEvent } from "@/lib/weekly-email";

type Sub = { email: string; city: string | null; token: string };

export function weeklyFrom(): string {
  return process.env.RESEND_WEEKLY_FROM || "TicketWave KE <weekly@ticketwave.co.ke>";
}

export async function loadWeeklyEvents(): Promise<WeeklyEvent[]> {
  const { data } = await getSupabaseAdmin().from("events").select(WEEKLY_EVENT_COLUMNS).eq("status", "approved");
  return (data || []) as WeeklyEvent[];
}

export async function sendWeekly(opts: { testTo?: string; testCity?: string | null } = {}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY is not set in Vercel." };

  const site = siteUrl();
  const days = weekendDays();
  const all = await loadWeeklyEvents();

  let subs: Sub[];
  if (opts.testTo) {
    subs = [{ email: opts.testTo, city: opts.testCity ?? null, token: "test" }];
  } else {
    const { data, error } = await getSupabaseAdmin()
      .from("newsletter_subscribers")
      .select("email, city, token")
      .is("unsubscribed_at", null);
    if (error) return { ok: false, error: error.message };
    subs = (data || []) as Sub[];
  }

  const messages = subs.map((s) => {
    const unsubscribeUrl = `${site}/unsubscribe?token=${s.token}`;
    const mail = buildWeeklyEmail({ site, days, all, city: cityByName(s.city), unsubscribeUrl });
    return {
      from: weeklyFrom(),
      to: [s.email],
      subject: opts.testTo ? `[Test] ${mail.subject}` : mail.subject,
      html: mail.html,
      text: mail.text,
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>`,
      },
    };
  });

  let sent = 0;
  const errors: string[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(batch),
      });
      if (res.ok) sent += batch.length;
      else errors.push(`${res.status} ${(await res.text()).slice(0, 300)}`);
    } catch (err) {
      errors.push(String(err));
    }
  }
  return { ok: errors.length === 0, subscribers: subs.length, sent, errors };
}
