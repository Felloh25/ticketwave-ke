import { NextResponse } from "next/server";
import { mpesaMode, paymentsAvailable } from "@/lib/mpesa";

// GET /api/pay/config — tells pages whether this visitor can pay with M-Pesa
// (test mode: admins only), and whether it's the test system (no real money).
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ enabled: await paymentsAvailable(), test: mpesaMode() === "sandbox" });
}
