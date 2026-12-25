"use client";

import { useState } from "react";
import { AlertOctagon, ArrowRight, CheckCircle2, FlipHorizontal2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface RevisionDiffViewProps {
  onOpenBoardAudit: (boardId: string) => void;
}

const DIFF_ROWS = [
  {
    metric: "Board Outline & Area",
    v1: "86.0 × 74.0 mm (6,364 mm²)",
    v2: "94.0 × 36.0 mm (3,384 mm²)",
    delta: "−46.8% area",
    status: "improved" as const,
  },
  {
    metric: "SMT Assembly Side",
    v1: "Top (28 SMD · 9 Basic LCSC)",
    v2: "Bottom Economic (28 SMD · 9 Basic)",
    delta: "1-side preserved",
    status: "neutral" as const,
  },
  {
    metric: "KiCad Silkscreen DRC",
    v1: "3 silk_overlap warnings",
    v2: "0 silk_overlap warnings",
    delta: "Fixed (−3)",
    status: "improved" as const,
  },
  {
    metric: "KiCad DRC Errors / Unconnected",
    v1: "0 errors / 0 unconnected",
    v2: "0 errors / 0 unconnected",
    delta: "Both clean",
    status: "neutral" as const,
  },
  {
    metric: "BAT+ / VBAT_RAW Width (3.0 A)",
    v1: "1.50 mm (59.1 mil) · PASS",
    v2: "0.25–0.50 mm (9.8 mil) · FAIL",
    delta: "−83% (IPC 3.4×)",
    status: "regressed" as const,
  },
  {
    metric: "Motor Traces M_FL1..RR2 (1.5 A)",
    v1: "1.20 mm (47.2 mil) · PASS",
    v2: "0.25–0.45 mm (9.8 mil) · FAIL",
    delta: "−79% (IPC 1.7×)",
    status: "regressed" as const,
  },
  {
    metric: "Bottom Buck ↔ U2 THT Clearance",
    v1: "N/A (Top nested bay)",
    v2: "0.39 mm/side (MP1584EN)",
    delta: "Flush trim + Kapton",
    status: "warning" as const,
  },
  {
    metric: "C_BULK1/2 16V Derating (8.4 V)",
    v1: "47.5% margin · PASS",
    v2: "47.5% margin · PASS",
    delta: "Compliant",
    status: "improved" as const,
  },
];

export function RevisionDiffView({ onOpenBoardAudit }: RevisionDiffViewProps) {
  const [v2Side, setV2Side] = useState<"top" | "bottom">("top");

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1E2A42] bg-[#0B1221] p-5">
        <div>
          <h2 className="text-lg font-bold text-white">
            Revision Audit: Sumo 4WD V1 → V2 Compact
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Real KiCad comparison across your two hardware revisions — verifying what improved
            and catching critical copper regressions that KiCad DRC missed.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenBoardAudit("sumo-v2-compact")}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#76B900] px-4 text-sm font-bold text-[#071002] transition hover:bg-[#88D200]"
        >
          Audit V2 in Workbench
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Key Diff KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
            Area Savings
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">−46.8%</div>
          <div className="mt-0.5 text-xs text-slate-300">6,364 → 3,384 mm²</div>
        </div>
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
            Silkscreen Overlaps
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">3 → 0</div>
          <div className="mt-0.5 text-xs text-slate-300">All fixed in V2</div>
        </div>
        <div className="rounded-xl border border-rose-500/45 bg-rose-950/25 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-rose-300">
            BAT+ Bus Regression
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">1.50 → 0.25 mm</div>
          <div className="mt-0.5 text-xs text-rose-200">IPC-2221 FAIL (3.4× load)</div>
        </div>
        <div className="rounded-xl border border-rose-500/45 bg-rose-950/25 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-rose-300">
            Motor Trace Regression
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">1.20 → 0.25 mm</div>
          <div className="mt-0.5 text-xs text-rose-200">IPC-2221 FAIL (1.7× load)</div>
        </div>
      </div>

      {/* Side-by-side real KiCad renders */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
          <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-4 py-2.5">
            <div>
              <span className="font-mono text-xs font-bold text-white">BASELINE · SUMO-4WD-V1</span>
              <span className="ml-2 font-mono text-[11px] text-slate-400">86 × 74 mm (Top)</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenBoardAudit("sumo-4wd-v1")}
              className="rounded border border-[#2C3F61] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-[#38BDF8]"
            >
              Inspect V1
            </button>
          </div>
          <div className="blueprint-dot-bg flex h-72 items-center justify-center p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/boards/sumo-v1-top.png"
              alt="Sumo 4WD V1 top KiCad render"
              className="max-h-full max-w-full rounded border border-[#243452] object-contain shadow-lg"
            />
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-[#76B900]/45 bg-[#0B1221]">
          <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-4 py-2.5">
            <div>
              <span className="font-mono text-xs font-bold text-[#A8F02B]">
                REVISION · SUMO-V2-COMPACT
              </span>
              <span className="ml-2 font-mono text-[11px] text-slate-400">
                94 × 36 mm ({v2Side === "top" ? "Top" : "Bottom"})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setV2Side((s) => (s === "top" ? "bottom" : "top"))}
              className="inline-flex items-center gap-1.5 rounded border border-[#38BDF8]/50 bg-[#38BDF8]/12 px-2.5 py-1 font-mono text-[11px] font-medium text-[#7DD3FC] hover:bg-[#38BDF8]/20"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              Flip to {v2Side === "top" ? "Bottom" : "Top"}
            </button>
          </div>
          <div className="blueprint-dot-bg flex h-72 items-center justify-center p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={v2Side === "top" ? "/boards/sumo-v2-top.png" : "/boards/sumo-v2-bottom.png"}
              alt={`Sumo V2 Compact ${v2Side} KiCad render`}
              className="max-h-full max-w-full rounded border border-[#243452] object-contain shadow-lg"
            />
          </div>
        </div>
      </div>

      {/* Semantic Comparison Table */}
      <div className="overflow-x-auto rounded-xl border border-[#1E2A42] bg-[#0B1221]">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Comparison of dimensions, KiCad DRC results, and IPC-2221 trace widths between Sumo 4WD V1 and V2 Compact
          </caption>
          <thead className="border-b border-[#182338] bg-[#0D1627] font-mono text-[11px] uppercase tracking-wider text-slate-300">
            <tr>
              <th scope="col" className="px-4 py-3">Parameter</th>
              <th scope="col" className="px-4 py-3">V1 (86×74 mm)</th>
              <th scope="col" className="px-4 py-3">V2 Compact (94×36 mm)</th>
              <th scope="col" className="px-4 py-3">Delta / Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#152036] text-xs">
            {DIFF_ROWS.map((row) => (
              <tr
                key={row.metric}
                className={cn(
                  row.status === "regressed" && "bg-rose-950/20",
                  row.status === "warning" && "bg-amber-950/15"
                )}
              >
                <th scope="row" className="px-4 py-3 font-semibold text-white">
                  {row.metric}
                </th>
                <td className="px-4 py-3 font-mono text-slate-300">{row.v1}</td>
                <td className="px-4 py-3 font-mono text-slate-100">{row.v2}</td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold",
                      row.status === "regressed" &&
                        "border-rose-500/50 bg-rose-500/20 text-rose-200",
                      row.status === "warning" &&
                        "border-amber-500/50 bg-amber-500/20 text-amber-200",
                      row.status === "improved" &&
                        "border-emerald-500/50 bg-emerald-500/20 text-emerald-200",
                      row.status === "neutral" &&
                        "border-slate-600 bg-slate-800 text-slate-300"
                    )}
                  >
                    {row.status === "regressed" && <AlertOctagon className="h-3 w-3" />}
                    {row.status === "improved" && <CheckCircle2 className="h-3 w-3" />}
                    {row.delta}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
