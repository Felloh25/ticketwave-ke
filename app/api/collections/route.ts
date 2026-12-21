import { NextResponse } from "next/server";
import { collectionCovers } from "@/lib/collections-data";

export const revalidate = 600;

export async function GET() {
  return NextResponse.json(await collectionCovers());
}
