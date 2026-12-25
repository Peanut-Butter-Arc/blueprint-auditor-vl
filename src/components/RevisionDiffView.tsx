"use client";

import { useState } from "react";
import { AlertOctagon, ArrowRight, CheckCircle2, FlipHorizontal2, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface RevisionDiffViewProps {
  onOpenBoardAudit: (boardId: string) => void;
}

const DIFF_ROWS = [
  {
    metric: "Board Outline & Area",
    v1: "86.0 × 74.0 mm (6,364 mm²)",
    v2: "94.0 × 36.0 mm (3,384 mm²)",
    v21: "94.0 × 36.0 mm (3,384 mm²)",
    badge: "−46.8% area kept",
    status: "fixed" as const,
  },
  {
    metric: "KiCad 10 DRC Errors / Unconnected",
    v1: "0 errors / 0 unconnected",
    v2: "0 errors / 0 unconnected",
    v21: "0 errors / 0 unconnected",
    badge: "DRC Clean",
    status: "fixed" as const,
  },
  {
    metric: "KiCad Silkscreen DRC",
    v1: "3 silk_overlap warnings",
    v2: "0 silk_overlap warnings",
    v21: "0 silk_overlap warnings",
    badge: "Fixed (−3)",
    status: "fixed" as const,
  },
  {
    metric: "BAT+ / VBAT Bus Width (3.0 A)",
    v1: "1.50 mm (59.1 mil) · PASS",
    v2: "0.25–0.50 mm (9.8 mil) · FAIL",
    v21: "1.50 mm (59.1 mil) · PASS",
    badge: "6× wider vs V2",
    status: "fixed" as const,
  },
  {
    metric: "Motor Traces M_FL1..RR2 (1.5 A)",
    v1: "1.20 mm (47.2 mil) · PASS",
    v2: "0.25–0.45 mm (9.8 mil) · FAIL",
    v21: "1.20 mm (47.2 mil) · PASS",
    badge: "+116% IPC margin",
    status: "fixed" as const,
  },
  {
    metric: "Bottom Buck ↔ U2 THT Clearance",
    v1: "Top nested bay",
    v2: "0.39 mm/side (MP1584EN)",
    v21: "3.39 mm/side (Mini-360)",
    badge: "+3.0 mm clearance",
    status: "fixed" as const,
  },
  {
    metric: "C_BULK1/2 16V Derating (8.4 V)",
    v1: "47.5% margin · PASS",
    v2: "47.5% margin · PASS",
    v21: "47.5% margin · PASS",
    badge: "Compliant",
    status: "fixed" as const,
  },
  {
    metric: "BlueprintAuditor VL Disposition",
    v1: "89/100 · APPROVED W/ WARN",
    v2: "33/100 · REJECTED (HOLD)",
    v21: "100/100 · APPROVED JLCPCB",
    badge: "CLOSED LOOP ✓",
    status: "hero" as const,
  },
];

export function RevisionDiffView({ onOpenBoardAudit }: RevisionDiffViewProps) {
  const [v2Side, setV2Side] = useState<"top" | "bottom">("bottom");
  const [v21Side, setV21Side] = useState<"top" | "bottom">("bottom");

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#76B900]/40 bg-[#0B1221] p-5">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#76B900]/45 bg-[#76B900]/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#B4F53A]">
            <ShieldCheck className="h-3.5 w-3.5" />
            CLOSED-LOOP REAL HARDWARE VERIFICATION (KICAD 10)
          </div>
          <h2 className="mt-2 text-lg font-bold text-white">
            Full Lifecycle: Sumo V1 → V2 Compact (Caught!) → V2.1 Fixed (100/100 JLCPCB)
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Real KiCad 10 boards generated, DRC-checked, and raytraced: BlueprintAuditor VL caught
            two hidden thermal bottlenecks in V2 that passed KiCad DRC, then verified the V2.1 fix
            to 100/100 approval before manufacturing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenBoardAudit("sumo-v2-compact")}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/35 px-3.5 text-xs font-bold text-rose-100 transition hover:bg-rose-950/55"
          >
            Inspect V2 Failure
          </button>
          <button
            type="button"
            onClick={() => onOpenBoardAudit("sumo-v2-1-fixed")}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#76B900] px-4 text-sm font-bold text-[#071002] transition hover:bg-[#88D200]"
          >
            Audit V2.1 Fixed (100/100)
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3-Stage Story KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-500/35 bg-amber-950/15 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
            Stage 1 · V1 Baseline
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">86×74 mm</div>
          <div className="mt-0.5 text-xs text-slate-300">6,364 mm² · 3 silk warnings</div>
        </div>
        <div className="rounded-xl border border-rose-500/45 bg-rose-950/25 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-rose-300">
            Stage 2 · V2 Caught by AI
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">0.25 mm FAIL</div>
          <div className="mt-0.5 text-xs text-rose-200">0 DRC err, but 3.4× overloaded!</div>
        </div>
        <div className="rounded-xl border border-emerald-500/45 bg-emerald-950/20 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
            Stage 3 · V2.1 Fixed Cu
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">1.50 / 1.20 mm</div>
          <div className="mt-0.5 text-xs text-emerald-200">0 neckdowns · 3.39 mm buck clr</div>
        </div>
        <div className="rounded-xl border border-[#76B900]/55 bg-[#76B900]/12 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#B4F53A]">
            V2.1 Release Verdict
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white">100/100 PASS</div>
          <div className="mt-0.5 text-xs text-slate-200">0 DRC · −46.8% area · JLCPCB ready</div>
        </div>
      </div>

      {/* 3-Card Real KiCad 10 Render Progression */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* V1 */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
          <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-3.5 py-2.5">
            <div>
              <span className="font-mono text-xs font-bold text-amber-300">1 · SUMO-4WD-V1</span>
              <span className="ml-2 font-mono text-[10px] text-slate-400">86×74 mm</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenBoardAudit("sumo-4wd-v1")}
              className="rounded border border-[#2C3F61] px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-[#38BDF8]"
            >
              Open V1
            </button>
          </div>
          <div className="blueprint-dot-bg flex h-56 items-center justify-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/boards/sumo-v1-top.png"
              alt="Sumo 4WD V1 top KiCad render"
              className="max-h-full max-w-full rounded border border-[#243452] object-contain shadow-lg"
            />
          </div>
          <div className="border-t border-[#182338] bg-[#09101D] px-3.5 py-2 font-mono text-[10px] text-slate-300">
            1.50 mm power OK · 3 silk_overlap warnings · oversized 6,364 mm²
          </div>
        </div>

        {/* V2 Compact (Caught!) */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-rose-500/45 bg-[#0B1221]">
          <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-3.5 py-2.5">
            <div>
              <span className="font-mono text-xs font-bold text-rose-300">2 · V2 COMPACT</span>
              <span className="ml-1.5 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-rose-200">
                REJECTED
              </span>
            </div>
            <button
              type="button"
              onClick={() => setV2Side((s) => (s === "top" ? "bottom" : "top"))}
              className="inline-flex items-center gap-1 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-1 font-mono text-[10px] text-[#7DD3FC] hover:bg-[#38BDF8]/20"
            >
              <FlipHorizontal2 className="h-3 w-3" />
              {v2Side === "top" ? "Bottom" : "Top"}
            </button>
          </div>
          <div className="blueprint-dot-bg flex h-56 items-center justify-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={v2Side === "top" ? "/boards/sumo-v2-top.png" : "/boards/sumo-v2-bottom.png"}
              alt={`Sumo V2 Compact ${v2Side} KiCad render`}
              className="max-h-full max-w-full rounded border border-[#243452] object-contain shadow-lg"
            />
          </div>
          <div className="border-t border-[#182338] bg-rose-950/20 px-3.5 py-2 font-mono text-[10px] text-rose-200">
            0 DRC err, but BAT+ &amp; motor traces narrowed to 0.25 mm + tight MP1584EN
          </div>
        </div>

        {/* V2.1 Fixed (100/100 APPROVED!) */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-[#76B900]/60 bg-[#0B1221] shadow-[0_0_24px_rgba(118,185,0,0.12)]">
          <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-3.5 py-2.5">
            <div>
              <span className="font-mono text-xs font-bold text-[#B4F53A]">3 · V2.1 FIXED</span>
              <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-200">
                100/100 PASS
              </span>
            </div>
            <button
              type="button"
              onClick={() => setV21Side((s) => (s === "top" ? "bottom" : "top"))}
              className="inline-flex items-center gap-1 rounded border border-[#76B900]/50 bg-[#76B900]/15 px-2 py-1 font-mono text-[10px] text-[#B4F53A] hover:bg-[#76B900]/25"
            >
              <FlipHorizontal2 className="h-3 w-3" />
              {v21Side === "top" ? "Bottom" : "Top"}
            </button>
          </div>
          <div className="blueprint-dot-bg flex h-56 items-center justify-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                v21Side === "top"
                  ? "/boards/sumo-v2-1-fixed-top.png"
                  : "/boards/sumo-v2-1-fixed-bottom.png"
              }
              alt={`Sumo V2.1 Fixed ${v21Side} KiCad 10 render`}
              className="max-h-full max-w-full rounded border border-[#243452] object-contain shadow-lg"
            />
          </div>
          <div className="border-t border-[#182338] bg-emerald-950/25 px-3.5 py-2 font-mono text-[10px] text-emerald-200">
            1.50 mm power · 1.20 mm motors · Mini-360 3.39 mm clr · 0 DRC · JLCPCB ready
          </div>
        </div>
      </div>

      {/* 3-Revision Semantic Comparison Table */}
      <div className="overflow-x-auto rounded-xl border border-[#1E2A42] bg-[#0B1221]">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Comparison of dimensions, KiCad 10 DRC results, and IPC-2221 copper trace widths across Sumo 4WD V1, V2 Compact, and V2.1 Fixed
          </caption>
          <thead className="border-b border-[#182338] bg-[#0D1627] font-mono text-[11px] uppercase tracking-wider text-slate-300">
            <tr>
              <th scope="col" className="px-4 py-3">Parameter</th>
              <th scope="col" className="px-4 py-3">V1 (86×74 mm)</th>
              <th scope="col" className="px-4 py-3 text-rose-300">V2 Compact (94×36)</th>
              <th scope="col" className="px-4 py-3 text-[#B4F53A]">V2.1 Fixed (94×36)</th>
              <th scope="col" className="px-4 py-3">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#152036] text-xs">
            {DIFF_ROWS.map((row) => {
              const v2Failed = row.v2.includes("FAIL") || row.v2.includes("REJECTED");
              return (
                <tr
                  key={row.metric}
                  className={cn(row.status === "hero" && "bg-[#76B900]/10")}
                >
                  <th scope="row" className="px-4 py-3 font-semibold text-white">
                    {row.metric}
                  </th>
                  <td className="px-4 py-3 font-mono text-slate-300">{row.v1}</td>
                  <td
                    className={cn(
                      "px-4 py-3 font-mono",
                      v2Failed ? "font-semibold text-rose-300" : "text-slate-200"
                    )}
                  >
                    {v2Failed && <AlertOctagon className="mr-1 inline h-3 w-3" />}
                    {row.v2}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-emerald-300">{row.v21}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold",
                        row.status === "hero"
                          ? "border-[#76B900]/60 bg-[#76B900]/20 text-[#B4F53A]"
                          : "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                      )}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {row.badge}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
