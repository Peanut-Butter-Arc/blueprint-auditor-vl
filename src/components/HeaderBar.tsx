"use client";

import {
  Activity,
  BarChart3,
  Cpu,
  Grid,
  Layers,
  Play,
  Square,
  Upload,
  Zap,
} from "lucide-react";
import type { AuditMode, BlueprintCase, SystemStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type WorkbenchTab = "workbench" | "tiles" | "benchmarks" | "architecture";

interface HeaderBarProps {
  blueprints: BlueprintCase[];
  selectedBlueprintId: string;
  onSelectBlueprint: (id: string) => void;
  onOpenUpload: () => void;
  mode: AuditMode;
  onChangeMode: (mode: AuditMode) => void;
  status: SystemStatus;
  isAuditing: boolean;
  onRunAudit: () => void;
  onStopAudit: () => void;
  activeTab: WorkbenchTab;
  onChangeTab: (tab: WorkbenchTab) => void;
}

const TABS: Array<{ id: WorkbenchTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "workbench", label: "Audit Workbench", icon: Layers },
  { id: "tiles", label: "Tile Inspector", icon: Grid },
  { id: "benchmarks", label: "Benchmark Lab", icon: BarChart3 },
  { id: "architecture", label: "Nebius Cloud Stack", icon: Cpu },
];

export function HeaderBar({
  blueprints,
  selectedBlueprintId,
  onSelectBlueprint,
  onOpenUpload,
  mode,
  onChangeMode,
  status,
  isAuditing,
  onRunAudit,
  onStopAudit,
  activeTab,
  onChangeTab,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1E2A42] bg-[#090F1D]/95 backdrop-blur-md">
      {/* Top Row: Brand + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#76B900]/45 bg-[#76B900]/12 text-[#76B900] shadow-[0_0_20px_rgba(118,185,0,0.16)]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">
                BlueprintAuditor <span className="text-[#76B900]">VL</span>
              </h1>
              <span className="hidden rounded border border-[#76B900]/35 bg-[#76B900]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#9CE322] sm:inline-block">
                NVIDIA Nemotron × Nebius
              </span>
            </div>
            <p className="font-mono text-[10px] text-slate-400">
              3-Tier Multimodal CAD · BOM · Regulatory Verifier
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Blueprint selector */}
          <select
            aria-label="Select engineering blueprint"
            value={selectedBlueprintId}
            onChange={(e) => onSelectBlueprint(e.target.value)}
            className="h-8 rounded-md border border-[#263552] bg-[#0E1628] px-2.5 font-mono text-xs text-slate-100 outline-none transition hover:border-[#38BDF8]/50 focus:border-[#38BDF8]"
          >
            {blueprints.map((bp) => (
              <option key={bp.id} value={bp.id}>
                {bp.code} — {bp.discipline}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#263552] bg-[#0E1628] px-2.5 text-xs font-medium text-slate-200 transition hover:border-[#38BDF8]/50 hover:text-white"
          >
            <Upload className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span className="hidden sm:inline">Upload</span>
          </button>

          {/* Mode Toggle */}
          <div className="flex h-8 items-center rounded-md border border-[#263552] bg-[#0A1120] p-0.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => onChangeMode("demo")}
              className={cn(
                "rounded px-2 py-1 transition",
                mode === "demo"
                  ? "bg-[#1C2A44] text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              Demo Replay
            </button>
            <button
              type="button"
              onClick={() => onChangeMode("live")}
              title={
                status.nebiusConfigured
                  ? "Direct Nebius Token Factory key detected"
                  : "Add NEBIUS_API_KEY in .env.local to activate live inference"
              }
              className={cn(
                "flex items-center gap-1.5 rounded px-2 py-1 transition",
                mode === "live"
                  ? "bg-[#76B900]/20 text-[#A8F02B]"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  status.nebiusConfigured ? "bg-[#76B900]" : "bg-amber-400"
                )}
              />
              Live Nebius
            </button>
          </div>

          {/* Primary Action Button */}
          {isAuditing ? (
            <button
              type="button"
              onClick={onStopAudit}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rose-500/60 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop Audit
            </button>
          ) : (
            <button
              type="button"
              onClick={onRunAudit}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#76B900] px-3.5 text-xs font-bold text-[#071002] shadow-[0_0_20px_rgba(118,185,0,0.3)] transition hover:bg-[#88D200]"
            >
              {mode === "live" ? (
                <Zap className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              Run Nemotron Audit
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-[#162035] px-4 lg:px-5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={cn(
                "relative flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-medium transition",
                active ? "text-[#38BDF8]" : "text-slate-400 hover:text-slate-200"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#38BDF8] to-[#76B900]" />
              )}
            </button>
          );
        })}

        <div className="ml-auto hidden items-center gap-3 font-mono text-[10px] text-slate-400 md:flex">
          <span className="flex items-center gap-1">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                status.nebiusConfigured ? "bg-[#76B900]" : "bg-amber-400"
              )}
            />
            Token Factory:{" "}
            <strong className="text-slate-200">
              {status.nebiusConfigured ? "Connected" : "Key Missing (Demo Ready)"}
            </strong>
          </span>
          <span className="h-3 w-px bg-[#24324E]" />
          <span className="flex items-center gap-1">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                status.gpuWorkerConfigured && status.gpuWorkerHealth?.reachable
                  ? "bg-[#38BDF8]"
                  : "bg-slate-500"
              )}
            />
            Tiler:{" "}
            <strong className="text-slate-200">
              {status.gpuWorkerConfigured && status.gpuWorkerHealth?.reachable
                ? status.gpuWorkerHealth.device || "Nebius GPU"
                : "Sharp Multi-Scale"}
            </strong>
          </span>
        </div>
      </nav>
    </header>
  );
}
