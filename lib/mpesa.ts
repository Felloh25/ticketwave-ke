// Server only. Safaricom Daraja "M-Pesa Express" (STK Push): sends a payment
// prompt to the buyer's phone, and asks Safaricom how a payment went.
//
// Settings (Vercel environment variables):
//   MPESA_ENV               "sandbox" (test, no real money) or "production" / "live"
//   MPESA_CONSUMER_KEY      from the Daraja app
//   MPESA_CONSUMER_SECRET   from the Daraja app
//   MPESA_SHORTCODE         the business short code (test: 174379)
//   MPESA_PASSKEY           the Lipa na M-Pesa Online passkey
//   MPESA_TRANSACTION_TYPE  optional: "CustomerBuyGoodsOnline" for a till
//                           (default "CustomerPayBillOnline")
//   MPESA_PARTY_B           optional: the till number money goes to, when it
//                           differs from MPESA_SHORTCODE (Buy Goods tills)
// (MPESA_CALLBACK_URL is not used: the result address is built from the site
//  address plus a secret, see callbackUrl().)
import { createHmac } from "crypto";
import { siteUrl } from "@/lib/ticket-code";

// Anything but "production" / "live" / "prod" is the test system.
const env = () => (/^(production|live|prod)$/i.test((process.env.MPESA_ENV || "").trim()) ? "production" : "sandbox");

function base(): string {
  if (process.env.MPESA_API_BASE) return process.env.MPESA_API_BASE.replace(/\/$/, ""); // tests only
  return env() === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
}

export function mpesaConfigured(): boolean {
  return Boolean(
    process.env.MPESA_CONSUMER_KEY && process.env.MPESA_CONSUMER_SECRET && process.env.MPESA_SHORTCODE && process.env.MPESA_PASSKEY
  );
}

export function mpesaMode(): "sandbox" | "production" {
  return env();
}

/** Can this visitor pay? Live mode: everyone. Test mode (no real money):
 *  admins only, so nobody gets a ticket or a featured listing for free. */
export async function paymentsAvailable(): Promise<boolean> {
  if (!mpesaConfigured()) return false;
  if (env() === "production") return true;
  const { isAdminRequest } = await import("@/lib/admin-auth");
  return isAdminRequest();
}

/** 07xx / 01xx / +2547xx / 2547xx  ->  2547xxxxxxxx, or null if it isn't a Kenyan mobile number. */
export function normalizePhone(raw: string): string | null {
  const d = String(raw || "").replace(/[^\d]/g, "");
  const m = d.match(/^(?:254|0)?([17]\d{8})$/);
  return m ? "254" + m[1] : null;
}

/** A secret in the payment-result address, so only Safaricom (who we gave it to) can post results. */
export function callbackKey(): string {
  return createHmac("sha256", process.env.MPESA_CONSUMER_SECRET || "unset").update("ticketwave-mpesa-callback").digest("hex").slice(0, 32);
}

export function callbackUrl(): string {
  return `${siteUrl()}/api/pay/callback?k=${callbackKey()}`;
}

function timestamp(): string {
  // Safaricom expects Kenya time, YYYYMMDDHHmmss.
  const t = new Date(Date.now() + 3 * 3600_000).toISOString();
  return t.slice(0, 19).replace(/[-T:]/g, "");
}

function password(ts: string): string {
  return Buffer.from(`${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${ts}`).toString("base64");
}

let cachedToken: { token: string; until: number } | null = null;

async function token(): Promise<string> {
  if (cachedToken && cachedToken.until > Date.now()) return cachedToken.token;
  const basic = Buffer.from(`${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`).toString("base64");
  const res = await fetch(`${base()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`M-Pesa sign-in failed (${res.status})`);
  const j = (await res.json()) as { access_token?: string; expires_in?: string | number };
  if (!j.access_token) throw new Error("M-Pesa sign-in returned no token");
  cachedToken = { token: j.access_token, until: Date.now() + (Number(j.expires_in) || 3599) * 1000 - 60_000 };
  return j.access_token;
}

export type StkStart = { ok: true; checkoutRequestId: string; merchantRequestId: string } | { ok: false; error: string };

/** Sends the payment prompt to the buyer's phone. */
export async function stkPush(opts: { phone: string; amount: number; reference: string; description: string }): Promise<StkStart> {
  const ts = timestamp();
  const shortcode = process.env.MPESA_SHORTCODE as string;
  const body = {
    BusinessShortCode: shortcode,
    Password: password(ts),
    Timestamp: ts,
    TransactionType: process.env.MPESA_TRANSACTION_TYPE || "CustomerPayBillOnline",
    Amount: Math.round(opts.amount),
    PartyA: opts.phone,
    PartyB: process.env.MPESA_PARTY_B || shortcode,
    PhoneNumber: opts.phone,
    CallBackURL: callbackUrl(),
    AccountReference: opts.reference.replace(/[^A-Za-z0-9]/g, "").slice(0, 12) || "TicketWave",
    TransactionDesc: opts.description.slice(0, 13) || "TicketWave",
  };
  try {
    const res = await fetch(`${base()}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const j = (await res.json().catch(() => ({}))) as Record<string, string>;
    if (res.ok && j.ResponseCode === "0" && j.CheckoutRequestID) {
      return { ok: true, checkoutRequestId: j.CheckoutRequestID, merchantRequestId: j.MerchantRequestID || "" };
    }
    console.error("STK push refused:", res.status, j);
    return { ok: false, error: j.errorMessage || j.ResponseDescription || "M-Pesa didn't accept the request." };
  } catch (err) {
    console.error("STK push error:", err);
    return { ok: false, error: "We couldn't reach M-Pesa. Please try again." };
  }
}

export type StkOutcome = "paid" | "cancelled" | "failed" | "pending";

/** What a Daraja result code means for us. */
export function outcomeOf(resultCode: number | string | null | undefined): StkOutcome {
  const c = Number(resultCode);
  if (resultCode === null || resultCode === undefined || resultCode === "" || Number.isNaN(c)) return "pending";
  if (c === 0) return "paid";
  if (c === 1032) return "cancelled"; // buyer cancelled the prompt
  return "failed"; // 1037 no response, 1 not enough money, 2001 wrong PIN, ...
}

/** Asks Safaricom how a payment went (backup for when the result doesn't arrive). */
export async function stkQuery(checkoutRequestId: string): Promise<{ outcome: StkOutcome; resultCode: number | null; desc: string }> {
  const ts = timestamp();
  try {
    const res = await fetch(`${base()}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: process.env.MPESA_SHORTCODE,
        Password: password(ts),
        Timestamp: ts,
        CheckoutRequestID: checkoutRequestId,
      }),
      cache: "no-store",
    });
    const j = (await res.json().catch(() => ({}))) as Record<string, string>;
    if (j.ResultCode !== undefined) {
      return { outcome: outcomeOf(j.ResultCode), resultCode: Number(j.ResultCode), desc: j.ResultDesc || "" };
    }
    // "The transaction is being processed" and similar: ask again later.
    return { outcome: "pending", resultCode: null, desc: j.errorMessage || "" };
  } catch {
    return { outcome: "pending", resultCode: null, desc: "" };
  }
}
