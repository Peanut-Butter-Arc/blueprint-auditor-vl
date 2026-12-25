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
import { FindingWhatIfCard } from "./FindingWhatIfCard";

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
  { id: "lightning", shortName: "1 · Lightning", role: "Parse", spec: "30B/3B" },
  { id: "super_vl", shortName: "2 · Super-VL", role: "Vision+Tools", spec: "120B/12B" },
  { id: "ultra", shortName: "3 · Ultra", role: "Arbitrate", spec: "550B/55B" },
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
  const [panelTab, setPanelTab] = useState<"findings" | "tools" | "trace">("findings");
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

  return (
    <div className="flex h-[550px] flex-col overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
      {/* Polite live region for assistive announcements */}
      <div aria-live="polite" className="sr-only">
        {summary
          ? `Audit complete for ${blueprintCode}: ${summary.disposition}, score ${summary.complianceScore} out of 100.`
          : errorMsg || ""}
      </div>

      {/* 3-Tier Progress Strip */}
      <div className="border-b border-[#182338] bg-[#0E1729] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            Nemotron 3-Tier Cascade
          </span>
          {summary && (
            <span className="rounded border border-[#76B900]/45 bg-[#76B900]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B4F53A]">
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
                    ? "border-[#76B900] bg-[#76B900]/15"
                    : isDone
                      ? "border-[#2A426B] bg-[#0A1221]"
                      : "border-[#1A263D] bg-[#080E1A]"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-white">{meta.shortName}</span>
                  {isRunning && <Loader2 className="h-3 w-3 animate-spin text-[#76B900]" />}
                  {isDone && <CheckCircle2 className="h-3 w-3 text-[#76B900]" />}
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-300">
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

      {/* Error */}
      {errorMsg && (
        <div role="alert" className="border-b border-rose-500/40 bg-rose-950/50 px-3 py-2.5 text-xs text-rose-100">
          <div className="flex items-start gap-2">
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {/* Disposition Banner */}
      {summary && (
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-b px-3.5 py-2.5",
            summary.disposition === "REJECT / REVISION REQUIRED"
              ? "border-rose-500/40 bg-rose-950/35"
              : summary.disposition === "APPROVED WITH WARNINGS"
                ? "border-amber-500/40 bg-amber-950/30"
                : "border-emerald-500/40 bg-emerald-950/30"
          )}
        >
          <div className="min-w-0">
            <div className="font-mono text-[11px] font-bold text-white">
              {summary.disposition}
            </div>
            <div className="font-mono text-[10px] text-slate-200">
              Score <strong>{summary.complianceScore}/100</strong> · {toolRecords.length} tools verified
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  summary.revisionOrderMarkdown,
                  `${blueprintCode.replace(/\s+/g, "_")}_ERO.md`,
                  "text/markdown"
                )
              }
              className="inline-flex items-center gap-1 rounded-md border border-[#304569] bg-[#0B1424] px-2 py-1 font-mono text-[10px] font-semibold text-slate-100 hover:border-[#76B900]"
            >
              <Download className="h-3 w-3 text-[#76B900]" />
              ERO.md
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  JSON.stringify({ blueprintCode, summary, findings, toolRecords, stages }, null, 2),
                  `${blueprintCode.replace(/\s+/g, "_")}_Audit.json`,
                  "application/json"
                )
              }
              className="inline-flex items-center gap-1 rounded-md border border-[#304569] bg-[#0B1424] px-2 py-1 font-mono text-[10px] font-semibold text-slate-100 hover:border-[#38BDF8]"
            >
              <FileJson className="h-3 w-3 text-[#38BDF8]" />
              JSON
            </button>
          </div>
        </div>
      )}

      {/* Inspector Tabs */}
      <div role="tablist" aria-label="Audit inspector panels" className="flex border-b border-[#182338] bg-[#0A1120] font-mono text-[11px]">
        <button
          role="tab"
          type="button"
          aria-selected={panelTab === "findings"}
          onClick={() => setPanelTab("findings")}
          className={cn(
            "relative flex-1 py-2.5 text-center font-semibold transition",
            panelTab === "findings" ? "text-white" : "text-slate-400 hover:text-slate-200"
          )}
        >
          Findings ({findings.length})
          {panelTab === "findings" && (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 border-b-2 border-[#76B900]" />
          )}
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={panelTab === "tools"}
          onClick={() => setPanelTab("tools")}
          className={cn(
            "relative flex flex-1 items-center justify-center gap-1 py-2.5 font-semibold transition",
            panelTab === "tools" ? "text-white" : "text-slate-400 hover:text-slate-200"
          )}
        >
          <Wrench className="h-3 w-3" />
          Tools ({toolRecords.length})
          {panelTab === "tools" && (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 border-b-2 border-[#38BDF8]" />
          )}
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={panelTab === "trace"}
          onClick={() => setPanelTab("trace")}
          className={cn(
            "relative flex flex-1 items-center justify-center gap-1 py-2.5 font-semibold transition",
            panelTab === "trace" ? "text-white" : "text-slate-400 hover:text-slate-200"
          )}
        >
          <BrainCircuit className="h-3 w-3" />
          Thinking
          {panelTab === "trace" && (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 border-b-2 border-purple-400" />
          )}
        </button>
      </div>

      {/* Body */}
      <div role="tabpanel" className="flex-1 overflow-y-auto p-3.5">
        {panelTab === "findings" && (
          <div className="space-y-2.5">
            {findings.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1 font-mono text-[10px]">
                {(
                  [
                    ["ALL", `All (${findings.length})`],
                    ["CRITICAL", `Critical (${criticalCount})`],
                    ["WARNING", `Warning (${warningCount})`],
                    ["VERIFIED", `OK (${verifiedCount})`],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={severityFilter === val}
                    onClick={() => setSeverityFilter(val)}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 transition",
                      severityFilter === val
                        ? "border-[#38BDF8] bg-[#38BDF8]/18 font-semibold text-white"
                        : "border-[#253552] bg-[#0E1729] text-slate-300 hover:text-white"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {filteredFindings.length === 0 ? (
              <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#22324F] px-5 text-center">
                <BrainCircuit className="mb-2.5 h-8 w-8 text-slate-500" />
                <p className="text-sm font-semibold text-slate-200">Ready to audit {blueprintCode}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Click <strong className="text-[#B4F53A]">Run Audit</strong> to slice real tiles,
                  verify copper trace widths &amp; clearances with deterministic physics tools, and
                  highlight every issue right on the board.
                </p>
              </div>
            ) : (
              filteredFindings.map((f) => {
                const selected = f.id === selectedFindingId;
                const ampacityTool = toolRecords.find(
                  (tr) =>
                    tr.toolName === "verify_pcb_trace_ampacity" &&
                    f.toolCallIds.includes(tr.id)
                );
                const whatIfNet =
                  ampacityTool && typeof ampacityTool.args.netName === "string"
                    ? ampacityTool.args.netName
                    : null;
                const whatIfCurrent =
                  ampacityTool ? Number(ampacityTool.args.currentA) : NaN;
                const whatIfWidthMil =
                  ampacityTool ? Number(ampacityTool.args.traceWidthMil) : NaN;
                const showWhatIf =
                  Boolean(whatIfNet) &&
                  Number.isFinite(whatIfCurrent) &&
                  whatIfCurrent > 0 &&
                  Number.isFinite(whatIfWidthMil) &&
                  whatIfWidthMil > 0;

                return (
                  <div
                    key={f.id}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      selected
                        ? "border-[#38BDF8] bg-[#13223E] shadow-[0_0_18px_rgba(56,189,248,0.18)]"
                        : "border-[#1F2E4A] bg-[#0E1729] hover:border-[#324B75]"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFinding(f.id)}
                      className="block w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {f.severity === "CRITICAL" && (
                            <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                          )}
                          {f.severity === "WARNING" && (
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          )}
                          {f.severity === "VERIFIED" && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          )}
                          <span className="font-mono text-[11px] font-bold text-white">{f.id}</span>
                          {f.boardSide && (
                            <span className="rounded bg-[#1B2B47] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#7DD3FC]">
                              {f.boardSide}
                            </span>
                          )}
                          <span className="rounded bg-[#1B2B47] px-1.5 py-0.5 font-mono text-[9px] text-slate-200">
                            {f.specClause}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-mono text-[10px] font-bold",
                            f.severity === "CRITICAL"
                              ? "text-rose-300"
                              : f.severity === "WARNING"
                                ? "text-amber-300"
                                : "text-emerald-300"
                          )}
                        >
                          {f.severity}
                        </span>
                      </div>

                      <div className="mt-1.5 text-xs font-semibold text-white">{f.title}</div>
                      <div className="mt-2 rounded-lg border border-[#1B2A44] bg-[#080E1A] p-2 font-mono text-[11px] leading-relaxed text-slate-200">
                        {f.calculationProof}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                        <strong className="text-white">Fix:</strong> {f.recommendedAction}
                      </p>
                    </button>

                    {showWhatIf && whatIfNet && (
                      <FindingWhatIfCard
                        blueprintCode={blueprintCode}
                        netName={whatIfNet}
                        currentA={whatIfCurrent}
                        traceWidthMil={whatIfWidthMil}
                        initialCopperOz={Number(ampacityTool?.args.copperOz) || 1}
                        initialTempRiseC={Number(ampacityTool?.args.tempRiseC) || 10}
                        layerType={
                          ampacityTool?.args.layerType === "internal" ? "internal" : "external"
                        }
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {panelTab === "tools" && (
          <div className="space-y-2">
            {toolRecords.length === 0 ? (
              <p className="py-12 text-center font-mono text-xs text-slate-400">
                Deterministic IPC-2221 / NEC / clearance tool proofs appear here during audit.
              </p>
            ) : (
              toolRecords.map((tr) => {
                const open = expandedToolId === tr.id;
                return (
                  <div key={tr.id} className="rounded-lg border border-[#22324F] bg-[#0E1729]">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setExpandedToolId(open ? null : tr.id)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold",
                              tr.passed
                                ? "bg-emerald-500/20 text-emerald-200"
                                : "bg-rose-500/20 text-rose-200"
                            )}
                          >
                            {tr.passed ? "PASS" : "FAIL"}
                          </span>
                          <span className="truncate font-mono text-xs font-semibold text-white">
                            {tr.toolName}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-slate-300">
                          {tr.summary}
                        </div>
                      </div>
                      {open ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                    </button>

                    {open && (
                      <div className="space-y-2 border-t border-[#1B2A44] bg-[#080E1A] p-3 font-mono text-[11px]">
                        <div>
                          <span className="text-slate-400">Formula: </span>
                          <span className="text-[#7DD3FC]">{tr.result.formula}</span>
                        </div>
                        <div className="text-slate-200">{tr.result.explanation}</div>
                        <pre className="overflow-x-auto rounded border border-[#17233B] bg-[#050811] p-2 text-[10px] text-slate-300">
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
          <div className="rounded-lg border border-[#22324F] bg-[#070C17] p-3.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-slate-200">
            {thinkingLog ||
              "Nemotron-3.5-Super-VL chain-of-thought reasoning stream appears here during audit."}
          </div>
        )}
      </div>
    </div>
  );
}
