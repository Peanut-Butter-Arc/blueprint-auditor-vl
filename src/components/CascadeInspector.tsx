"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileJson,
  Loader2,
  Wrench,
} from "lucide-react";
import type {
  AuditFinding,
  AuditSummary,
  CascadeStageId,
  Severity,
  StageTelemetry,
  ToolCallRecord,
} from "@/lib/types";
import { cn, formatMs, formatUsd } from "@/lib/utils";

interface CascadeInspectorProps {
  stages: Record<CascadeStageId, StageTelemetry>;
  thinkingLog: string;
  toolRecords: ToolCallRecord[];
  findings: AuditFinding[];
  selectedFindingId: string | null;
  onSelectFinding: (id: string) => void;
  summary: AuditSummary | null;
  errorMsg: string | null;
  blueprintCode: string;
}

const STAGE_META: Array<{
  id: CascadeStageId;
  shortName: string;
  role: string;
  spec: string;
}> = [
  { id: "lightning", shortName: "1 · Lightning", role: "BOM/Spec Parse", spec: "30B / 3B act." },
  { id: "super_vl", shortName: "2 · Super-VL", role: "Vision + Tools", spec: "120B / 12B act." },
  { id: "ultra", shortName: "3 · Ultra", role: "Arbitration", spec: "550B / 55B act." },
];

export function CascadeInspector({
  stages,
  thinkingLog,
  toolRecords,
  findings,
  selectedFindingId,
  onSelectFinding,
  summary,
  errorMsg,
  blueprintCode,
}: CascadeInspectorProps) {
  const [panelTab, setPanelTab] = useState<"findings" | "trace" | "tools">("findings");
  const [severityFilter, setSeverityFilter] = useState<"ALL" | Severity>("ALL");
  const [expandedToolId, setExpandedToolId] = useState<string | null>(null);

  const filteredFindings = findings.filter((f) =>
    severityFilter === "ALL" ? true : f.severity === severityFilter
  );

  const criticalCount = findings.filter((f) => f.severity === "CRITICAL").length;
  const warningCount = findings.filter((f) => f.severity === "WARNING").length;
  const verifiedCount = findings.filter((f) => f.severity === "VERIFIED").length;

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMd = () => {
    if (!summary) return;
    downloadFile(
      summary.revisionOrderMarkdown,
      `${blueprintCode.replace(/\s+/g, "_")}_Revision_Order.md`,
      "text/markdown"
    );
  };

  const handleExportJson = () => {
    const payload = { blueprintCode, summary, findings, toolRecords, stages };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `${blueprintCode.replace(/\s+/g, "_")}_Audit.json`,
      "application/json"
    );
  };

  return (
    <div className="flex h-[540px] flex-col overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
      {/* 3-Tier NVIDIA Nemotron Cascade Strip */}
      <div className="border-b border-[#182338] bg-[#0E1729] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            NVIDIA Nemotron 3-Tier Cascade
          </span>
          {summary && (
            <span className="rounded border border-[#76B900]/40 bg-[#76B900]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#A8F02B]">
              {summary.benchmark.costSavingsPct}% saved vs Ultra
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {STAGE_META.map((meta) => {
            const st = stages[meta.id];
            const isRunning = st.status === "running";
            const isDone = st.status === "complete";
            return (
              <div
                key={meta.id}
                className={cn(
                  "rounded-lg border px-2 py-1.5 transition",
                  isRunning
                    ? "border-[#76B900] bg-[#76B900]/12 shadow-[0_0_14px_rgba(118,185,0,0.2)]"
                    : isDone
                      ? "border-[#253A5C] bg-[#09111F]"
                      : "border-[#1A263D] bg-[#080E1A] opacity-70"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-white">{meta.shortName}</span>
                  {isRunning && <Loader2 className="h-3 w-3 animate-spin text-[#76B900]" />}
                  {isDone && <CheckCircle2 className="h-3 w-3 text-[#76B900]" />}
                </div>
                <div className="mt-0.5 truncate text-[10px] text-slate-400">{meta.role}</div>
                <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-slate-300">
                  <span>{st.totalMs > 0 ? formatMs(st.totalMs) : meta.spec}</span>
                  <span className="text-[#7DD3FC]">
                    {st.estimatedCostUsd > 0 ? formatUsd(st.estimatedCostUsd) : "—"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Disposition Banner / Error Banner */}
      {errorMsg && (
        <div className="border-b border-rose-500/40 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
          <div className="flex items-start gap-2">
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {summary && (
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-b px-3 py-2",
            summary.disposition === "REJECT / REVISION REQUIRED"
              ? "border-rose-500/35 bg-rose-950/35"
              : summary.disposition === "APPROVED WITH WARNINGS"
                ? "border-amber-500/35 bg-amber-950/30"
                : "border-emerald-500/35 bg-emerald-950/30"
          )}
        >
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-bold tracking-wide text-white">
              {summary.disposition}
            </div>
            <div className="font-mono text-[10px] text-slate-300">
              Score <strong className="text-white">{summary.complianceScore}/100</strong> ·{" "}
              {summary.costDeltaUsd > 0
                ? `+$${summary.costDeltaUsd.toFixed(2)} BOM Δ`
                : "Zero BOM $ delta"}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleExportMd}
              title="Export Engineering Revision Order (.md)"
              className="inline-flex items-center gap-1 rounded border border-[#2C3E5E] bg-[#0B1424] px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-[#76B900]"
            >
              <Download className="h-3 w-3 text-[#76B900]" />
              ERO.md
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              title="Export full telemetry & findings JSON"
              className="inline-flex items-center gap-1 rounded border border-[#2C3E5E] bg-[#0B1424] px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-[#38BDF8]"
            >
              <FileJson className="h-3 w-3 text-[#38BDF8]" />
              JSON
            </button>
          </div>
        </div>
      )}

      {/* Inspector Tabs */}
      <div className="flex border-b border-[#182338] bg-[#0A1120] font-mono text-[11px]">
        <button
          type="button"
          onClick={() => setPanelTab("findings")}
          className={cn(
            "flex-1 py-2 text-center transition",
            panelTab === "findings"
              ? "border-b-2 border-[#76B900] text-white"
              : "text-slate-400 hover:text-slate-200"
          )}
        >
          Findings ({findings.length})
        </button>
        <button
          type="button"
          onClick={() => setPanelTab("tools")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1 py-2 transition",
            panelTab === "tools"
              ? "border-b-2 border-[#38BDF8] text-white"
              : "text-slate-400 hover:text-slate-200"
          )}
        >
          <Wrench className="h-3 w-3" />
          Tools ({toolRecords.length})
        </button>
        <button
          type="button"
          onClick={() => setPanelTab("trace")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1 py-2 transition",
            panelTab === "trace"
              ? "border-b-2 border-[#A78BFA] text-white"
              : "text-slate-400 hover:text-slate-200"
          )}
        >
          <BrainCircuit className="h-3 w-3" />
          Thinking
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {panelTab === "findings" && (
          <div className="space-y-2.5">
            {findings.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1 font-mono text-[10px]">
                {(
                  [
                    ["ALL", `All (${findings.length})`],
                    ["CRITICAL", `Critical (${criticalCount})`],
                    ["WARNING", `Warning (${warningCount})`],
                    ["VERIFIED", `Verified (${verifiedCount})`],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSeverityFilter(val)}
                    className={cn(
                      "rounded-full border px-2 py-0.5 transition",
                      severityFilter === val
                        ? "border-[#38BDF8] bg-[#38BDF8]/15 text-white"
                        : "border-[#22314C] bg-[#0E1729] text-slate-400 hover:text-slate-200"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {filteredFindings.length === 0 ? (
              <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-[#1F2D47] px-4 text-center">
                <BrainCircuit className="mb-2 h-7 w-7 text-slate-600" />
                <p className="text-xs font-medium text-slate-300">Ready to audit {blueprintCode}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Click <strong className="text-[#76B900]">Run Nemotron Audit</strong> to run real
                  multi-scale tiling, physics/code tool verification, and finding localization.
                </p>
              </div>
            ) : (
              filteredFindings.map((f) => {
                const selected = f.id === selectedFindingId;
                return (
                  <div
                    key={f.id}
                    onClick={() => onSelectFinding(f.id)}
                    className={cn(
                      "cursor-pointer rounded-lg border p-2.5 transition",
                      selected
                        ? "border-[#38BDF8] bg-[#12203A] shadow-[0_0_16px_rgba(56,189,248,0.16)]"
                        : "border-[#1C2A44] bg-[#0E1627] hover:border-[#2C4166]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {f.severity === "CRITICAL" && (
                          <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        )}
                        {f.severity === "WARNING" && (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        )}
                        {f.severity === "VERIFIED" && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        )}
                        <span className="font-mono text-[10px] font-bold text-white">{f.id}</span>
                        <span className="rounded bg-[#17233B] px-1.5 py-0.5 font-mono text-[9px] text-[#7DD3FC]">
                          {f.tileId}
                        </span>
                        <span className="rounded bg-[#17233B] px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                          {f.specClause}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "font-mono text-[9px] font-bold",
                          f.severity === "CRITICAL"
                            ? "text-rose-400"
                            : f.severity === "WARNING"
                              ? "text-amber-400"
                              : "text-emerald-400"
                        )}
                      >
                        {f.severity}
                      </span>
                    </div>

                    <h3 className="mt-1.5 text-xs font-semibold text-slate-100">{f.title}</h3>
                    <p className="mt-1 font-mono text-[10px] text-slate-400">{f.drawingCallout}</p>

                    <div className="mt-2 rounded border border-[#1B2841] bg-[#080E1A] p-2 font-mono text-[10px] leading-relaxed text-slate-300">
                      {f.calculationProof}
                    </div>

                    <p className="mt-1.5 text-[11px] text-slate-400">
                      <strong className="text-slate-200">Action:</strong> {f.recommendedAction}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        )}

        {panelTab === "tools" && (
          <div className="space-y-2">
            {toolRecords.length === 0 ? (
              <p className="py-10 text-center font-mono text-[11px] text-slate-500">
                Deterministic engineering tool calls will appear here as Super-VL executes them.
              </p>
            ) : (
              toolRecords.map((tr) => {
                const open = expandedToolId === tr.id;
                return (
                  <div
                    key={tr.id}
                    className="rounded-lg border border-[#1D2B46] bg-[#0E1628]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedToolId(open ? null : tr.id)}
                      className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 font-mono text-[9px] font-bold",
                              tr.passed
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-rose-500/20 text-rose-300"
                            )}
                          >
                            {tr.passed ? "PASS" : "FAIL"}
                          </span>
                          <span className="truncate font-mono text-[11px] font-semibold text-white">
                            {tr.toolName}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                          {tr.summary}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 font-mono text-[9px] text-slate-500">
                        <span>{tr.durationMs}ms</span>
                        {open ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </button>

                    {open && (
                      <div className="space-y-2 border-t border-[#18243A] bg-[#080E1A] p-2.5 font-mono text-[10px]">
                        <div>
                          <span className="text-slate-500">Formula: </span>
                          <span className="text-[#7DD3FC]">{tr.result.formula}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Margin: </span>
                          <span className={tr.passed ? "text-emerald-300" : "text-rose-300"}>
                            {tr.result.marginPercent >= 0 ? "+" : ""}
                            {tr.result.marginPercent}%
                          </span>
                        </div>
                        <div className="text-slate-300">{tr.result.explanation}</div>
                        <pre className="overflow-x-auto rounded border border-[#17233B] bg-[#050811] p-2 text-[9px] text-slate-400">
                          {JSON.stringify(tr.args, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {panelTab === "trace" && (
          <div className="rounded-lg border border-[#1D2B46] bg-[#070C17] p-3 font-mono text-[11px] leading-relaxed text-slate-300 whitespace-pre-wrap">
            {thinkingLog ||
              "Nemotron-3.5-Super-VL chain-of-thought reasoning stream (enable_thinking: true) will appear here during execution."}
          </div>
        )}
      </div>
    </div>
  );
}
