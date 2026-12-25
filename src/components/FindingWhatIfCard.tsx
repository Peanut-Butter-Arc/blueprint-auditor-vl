"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Sliders } from "lucide-react";
import { verifyPcbTraceAmpacity } from "@/lib/engineering/tools";
import { cn } from "@/lib/utils";

const MIL_TO_MM = 0.0254;

export interface WhatIfTraceParams {
  netName: string;
  currentA: number;
  traceWidthMil: number;
  initialCopperOz?: number;
  initialTempRiseC?: number;
  layerType?: "external" | "internal";
  blueprintCode: string;
}

export function buildKicadNetclassPatchJson(params: {
  blueprintCode: string;
  netName: string;
  currentA: number;
  copperOz: number;
  tempRiseC: number;
  layerType: "external" | "internal";
  minWidthMil: number;
}): Record<string, unknown> {
  const minWidthMm = params.minWidthMil * MIL_TO_MM;
  // Round up to clean JLCPCB-friendly 0.05 mm manufacturing step
  const recommendedMm = Number(Math.max(0.25, Math.ceil(minWidthMm * 20) / 20).toFixed(2));
  const isMotor = /M_|MOT|MOTOR|PHASE|TB6612/i.test(params.netName);
  const className = isMotor ? "Motor_Outputs" : "Power_HighCurrent";

  // Expand comma/slash/range net labels cleanly into explicit KiCad netclass assignments
  const rawTokens = params.netName
    .replace(/\(.*?\)/g, "")
    .split(/[/,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const expandedNets: string[] = [];
  for (const tok of rawTokens) {
    if (/M_FL1\.\.M_RR2/i.test(tok)) {
      expandedNets.push("M_FL1", "M_FL2", "M_RL1", "M_RL2", "M_FR1", "M_FR2", "M_RR1", "M_RR2");
    } else {
      expandedNets.push(tok);
    }
  }
  const uniqueNets = expandedNets.length > 0 ? [...new Set(expandedNets)] : [params.netName];

  const netclassAssignments: Record<string, string[]> = {};
  for (const net of uniqueNets) {
    netclassAssignments[net] = [className];
  }

  return {
    _generated_by: "BlueprintAuditor VL — Interactive IPC-2221 What-If Simulator",
    _how_to_apply:
      "Merge `net_settings` into your `<project>.kicad_pro` file and re-run KiCad routing/DRC.",
    _physics_basis: {
      board: params.blueprintCode,
      standard: "IPC-2221",
      current_a: params.currentA,
      copper_oz: params.copperOz,
      temp_rise_c: params.tempRiseC,
      layer_type: params.layerType,
      ipc_min_width_mil: params.minWidthMil,
      ipc_min_width_mm: Number(minWidthMm.toFixed(3)),
      recommended_track_width_mm: recommendedMm,
    },
    net_settings: {
      classes: [
        {
          name: className,
          clearance: recommendedMm >= 1.0 ? 0.2 : 0.18,
          track_width: recommendedMm,
          via_diameter: recommendedMm >= 1.2 ? 1.0 : recommendedMm >= 0.6 ? 0.8 : 0.6,
          via_drill: recommendedMm >= 1.2 ? 0.5 : recommendedMm >= 0.6 ? 0.4 : 0.3,
          microvia_diameter: 0.3,
          microvia_drill: 0.1,
        },
      ],
      netclass_assignments: netclassAssignments,
    },
  };
}

export function FindingWhatIfCard({
  netName,
  currentA,
  traceWidthMil,
  initialCopperOz = 1,
  initialTempRiseC = 10,
  layerType = "external",
  blueprintCode,
}: WhatIfTraceParams) {
  const [copperOz, setCopperOz] = useState<1 | 2>(initialCopperOz >= 2 ? 2 : 1);
  const [tempRiseC, setTempRiseC] = useState<10 | 20>(initialTempRiseC >= 20 ? 20 : 10);
  const [copied, setCopied] = useState(false);

  const sim = useMemo(
    () =>
      verifyPcbTraceAmpacity({
        netName,
        currentA,
        traceWidthMil,
        copperOz,
        tempRiseC,
        layerType,
      }),
    [netName, currentA, traceWidthMil, copperOz, tempRiseC, layerType]
  );

  const minWidthMil = Number(sim.raw.minWidthMil) || 0;
  const minWidthMm = minWidthMil * MIL_TO_MM;
  const actualMm = traceWidthMil * MIL_TO_MM;
  const maxSafeA = Number(sim.raw.maxSafeCurrentA) || 0;
  const fillPct = minWidthMil > 0 ? Math.min(100, Math.round((traceWidthMil / minWidthMil) * 100)) : 100;

  const patchJson = useMemo(
    () =>
      JSON.stringify(
        buildKicadNetclassPatchJson({
          blueprintCode,
          netName,
          currentA,
          copperOz,
          tempRiseC,
          layerType,
          minWidthMil,
        }),
        null,
        2
      ),
    [blueprintCode, netName, currentA, copperOz, tempRiseC, layerType, minWidthMil]
  );

  const handleDownloadPatch = () => {
    const safeSlug = netName.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_|_$/g, "").slice(0, 32);
    const blob = new Blob([patchJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeSlug || "net"}_kicad_netclass_patch.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPatch = () => {
    void navigator.clipboard.writeText(patchJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mt-2.5 rounded-lg border border-[#24385A] bg-[#070D19] p-2.5 font-mono text-[10px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1 font-bold text-[#7DD3FC]">
          <Sliders className="h-3 w-3" />
          What-If IPC-2221 ({currentA} A)
        </span>
        <span
          className={cn(
            "rounded px-1.5 py-0.5 text-[9px] font-bold",
            sim.passed
              ? "bg-emerald-500/20 text-emerald-200"
              : "bg-rose-500/20 text-rose-200"
          )}
        >
          {sim.passed ? "PASSES" : `${sim.raw.overloadRatio}× OVERLOAD`}
        </span>
      </div>

      {/* Quick Toggle Selectors: 1 oz <-> 2 oz Cu and dT 10 C <-> 20 C */}
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <div className="flex items-center rounded-md border border-[#1E2E4A] bg-[#0B1324] p-0.5">
          {([1, 2] as const).map((oz) => (
            <button
              key={oz}
              type="button"
              aria-pressed={copperOz === oz}
              onClick={() => setCopperOz(oz)}
              className={cn(
                "flex-1 rounded px-1.5 py-1 text-center text-[10px] font-semibold transition",
                copperOz === oz
                  ? "bg-[#76B900]/25 text-[#B4F53A]"
                  : "text-slate-400 hover:text-white"
              )}
            >
              {oz} oz Cu
            </button>
          ))}
        </div>

        <div className="flex items-center rounded-md border border-[#1E2E4A] bg-[#0B1324] p-0.5">
          {([10, 20] as const).map((dt) => (
            <button
              key={dt}
              type="button"
              aria-pressed={tempRiseC === dt}
              onClick={() => setTempRiseC(dt)}
              className={cn(
                "flex-1 rounded px-1.5 py-1 text-center text-[10px] font-semibold transition",
                tempRiseC === dt
                  ? "bg-[#38BDF8]/25 text-[#7DD3FC]"
                  : "text-slate-400 hover:text-white"
              )}
            >
              ΔT {dt} °C
            </button>
          ))}
        </div>
      </div>

      {/* Live Recalculated Minimum Width */}
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px]">
        <span className="text-slate-400">
          Actual: <strong className="text-slate-100">{actualMm.toFixed(2)} mm</strong> ({maxSafeA} A)
        </span>
        <span className="text-slate-300">
          Min req:{" "}
          <strong className={sim.passed ? "text-emerald-300" : "text-amber-300"}>
            {minWidthMm.toFixed(2)} mm
          </strong>{" "}
          ({minWidthMil} mil)
        </span>
      </div>

      {/* Width Ratio Bar */}
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#152238]">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-200",
            sim.passed ? "bg-emerald-400" : "bg-rose-500"
          )}
          style={{ width: `${Math.max(8, fillPct)}%` }}
        />
      </div>

      {/* KiCad Netclass Patch Actions */}
      <div className="mt-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleDownloadPatch}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[#76B900]/50 bg-[#76B900]/15 px-2 py-1.5 text-[10px] font-bold text-[#B4F53A] transition hover:bg-[#76B900]/25"
        >
          <Download className="h-3 w-3" />
          Download KiCad Netclass Patch (.json)
        </button>
        <button
          type="button"
          onClick={handleCopyPatch}
          aria-label="Copy KiCad Netclass Patch JSON"
          className="inline-flex items-center gap-1 rounded-md border border-[#2B3F63] bg-[#0E182B] px-2 py-1.5 text-[10px] text-slate-200 hover:border-[#38BDF8]"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
