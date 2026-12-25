import { NextResponse } from "next/server";
import { runReproducibleBenchmarkSuite } from "@/lib/nebius/benchmarks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const report = await runReproducibleBenchmarkSuite();
  return NextResponse.json(report);
}
