import { NextResponse } from "next/server";
import { BLUEPRINT_SAMPLES } from "@/lib/blueprint/samples";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ blueprints: BLUEPRINT_SAMPLES });
}
