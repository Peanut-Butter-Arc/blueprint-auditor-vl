"use client";

import {
  Activity,
  BarChart3,
  GitCompareArrows,
  Grid,
  Layers,
  Play,
  Square,
  Upload,
  Zap,
} from "lucide-react";
import type { AuditMode, BlueprintCase, SystemStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type WorkbenchTab = "audit" | "diff" | "tiles" | "system";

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

const TABS: Array<{
  id: WorkbenchTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "audit", label: "Audit", icon: Layers },
  { id: "diff", label: "V1 → V2 Diff", icon: GitCompareArrows },
  { id: "tiles", label: "Tiles", icon: Grid },
  { id: "system", label: "Benchmarks & Stack", icon: BarChart3 },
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
  const realBoards = blueprints.filter((b) => b.isRealHardware);
  const customBoards = blueprints.filter((b) => b.discipline === "Custom");
  const refBoards = blueprints.filter((b) => !b.isRealHardware && b.discipline !== "Custom");

  return (
    <header className="sticky top-0 z-30 border-b border-[#1E2A42] bg-[#090F1D]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#76B900]/50 bg-[#76B900]/12 text-[#76B900]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">
                BlueprintAuditor <span className="text-[#76B900]">VL</span>
              </h1>
              <span className="hidden rounded border border-[#76B900]/40 bg-[#76B900]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#B4F53A] sm:inline-block">
                Nemotron × Nebius
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              Hardware PCB, BOM &amp; Regulatory Verifier
            </p>
          </div>
        </div>

        {/* Simple Primary Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="board-selector" className="sr-only">
            Select board or blueprint
          </label>
          <select
            id="board-selector"
            value={selectedBlueprintId}
            onChange={(e) => onSelectBlueprint(e.target.value)}
            className="h-9 max-w-[290px] rounded-lg border border-[#2B3D5E] bg-[#0E1729] px-3 font-mono text-xs text-slate-100 transition hover:border-[#38BDF8]/60"
          >
            {customBoards.length > 0 && (
              <optgroup label="Uploaded">
                {customBoards.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.code} — {bp.discipline}
                  </option>
                ))}
              </optgroup>
            )}
            {realBoards.length > 0 && (
              <optgroup label="Your Real PCBs (KiCad)">
                {realBoards.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    ★ {bp.code} ({bp.boardDimensionsMm ? `${bp.boardDimensionsMm.width}×${bp.boardDimensionsMm.height}mm` : "PCB"})
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Reference Blueprints">
              {refBoards.map((bp) => (
                <option key={bp.id} value={bp.id}>
                  {bp.code} — {bp.discipline}
                </option>
              ))}
            </optgroup>
          </select>

          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2B3D5E] bg-[#0E1729] px-3 text-xs font-medium text-slate-200 transition hover:border-[#38BDF8]/60 hover:text-white"
          >
            <Upload className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Upload PCB</span>
          </button>

          {/* Compact Mode Switch */}
          <div className="flex h-9 items-center rounded-lg border border-[#2B3D5E] bg-[#0A1120] p-0.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => onChangeMode("demo")}
              aria-pressed={mode === "demo"}
              className={cn(
                "rounded-md px-2.5 py-1 transition",
                mode === "demo"
                  ? "bg-[#1F2F4D] font-semibold text-white"
                  : "text-slate-300 hover:text-white"
              )}
            >
              Demo
            </button>
            <button
              type="button"
              onClick={() => onChangeMode("live")}
              aria-pressed={mode === "live"}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 transition",
                mode === "live"
                  ? "bg-[#76B900]/20 font-semibold text-[#B4F53A]"
                  : "text-slate-300 hover:text-white"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  status.nebiusConfigured ? "bg-[#76B900]" : "bg-amber-400"
                )}
              />
              Live
            </button>
          </div>

          {isAuditing ? (
            <button
              type="button"
              onClick={onStopAudit}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-500/15 px-4 text-xs font-bold text-rose-100 transition hover:bg-rose-500/25"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={onRunAudit}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#76B900] px-4 text-xs font-bold text-[#071002] shadow-[0_0_20px_rgba(118,185,0,0.28)] transition hover:bg-[#88D200]"
            >
              {mode === "live" ? (
                <Zap className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              Run Audit
            </button>
          )}
        </div>
      </div>

      {/* Streamlined 4-Tab Bar (WCAG non-color border indicator) */}
      <div className="border-t border-[#162035]">
        <div className="mx-auto flex max-w-[1600px] items-center gap-1 overflow-x-auto px-4 lg:px-6">
          <div role="tablist" aria-label="Workbench views" className="flex items-center gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => onChangeTab(tab.id)}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 px-3.5 py-2.5 text-xs font-semibold transition",
                    active ? "text-white" : "text-slate-400 hover:text-slate-200"
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5", active ? "text-[#76B900]" : "text-slate-400")} />
                  {tab.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 border-b-2 border-[#76B900]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="ml-auto hidden items-center gap-3 font-mono text-[11px] text-slate-300 md:flex">
            <span className="flex items-center gap-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  status.nebiusConfigured ? "bg-[#76B900]" : "bg-amber-400"
                )}
              />
              {status.nebiusConfigured ? "Nebius Live" : "Demo Ready (add key for Live)"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
