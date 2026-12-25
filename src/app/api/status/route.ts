import { NextResponse } from "next/server";
import { getSystemStatus } from "@/lib/nebius/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getSystemStatus(true);
  return NextResponse.json(status);
}
