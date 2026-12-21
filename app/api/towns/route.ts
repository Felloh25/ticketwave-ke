import { NextResponse } from "next/server";
import { activeTowns } from "@/lib/town-hub";

// The towns that have something on (events, places or clubs), busiest first.
export const revalidate = 1800;

export async function GET() {
  return NextResponse.json(await activeTowns());
}
