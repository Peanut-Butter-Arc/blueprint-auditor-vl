"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ClipboardList, ShieldCheck } from "lucide-react";
import type { AuditFinding, BlueprintCase, BoardSide, NormalizedBBox } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BomSpecDrawerProps {
  blueprint: BlueprintCase;
  findings: AuditFinding[];
  onHighlightBBox: (bbox: NormalizedBBox | null, side?: BoardSide) => void;
  onSelectFinding: (id: string) => void;
}

export function BomSpecDrawer({
  blueprint,
  findings,
  onHighlightBBox,
  onSelectFinding,
}: BomSpecDrawerProps) {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<"bom" | "spec">("bom");

  const getBomStatus = (lineId: string) => {
    const related = findings.filter((f) => f.bomLineId === lineId);
    if (related.some((f) => f.severity === "CRITICAL")) {
      return { label: "VIOLATION", findingId: related[0].id, style: "bg-rose-500/20 text-rose-200 border-rose-500/45" };
    }
    if (related.some((f) => f.severity === "WARNING")) {
      return { label: "WARNING", findingId: related[0].id, style: "bg-amber-500/20 text-amber-200 border-amber-500/45" };
    }
    if (related.some((f) => f.severity === "VERIFIED")) {
      return { label: "VERIFIED", findingId: related[0].id, style: "bg-emerald-500/20 text-emerald-200 border-emerald-500/45" };
    }
    return { label: findings.length > 0 ? "MATCH" : "PENDING", findingId: null, style: "bg-slate-800 text-slate-300 border-slate-600" };
  };

  const getClauseViolation = (clauseId: string) =>
    findings.find((f) => f.specClause === clauseId && f.severity !== "VERIFIED");

  return (
    <div className="overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
      <div className="flex items-center justify-between border-b border-[#182338] bg-[#0E1729] px-3.5 py-2">
        <div role="tablist" aria-label="BOM and specifications" className="flex items-center gap-2 font-mono text-xs">
          <button
            role="tab"
            type="button"
            aria-selected={tab === "bom"}
            onClick={() => {
              setTab("bom");
              setOpen(true);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition",
              tab === "bom" ? "bg-[#1C2D4D] font-semibold text-white" : "text-slate-300 hover:text-white"
            )}
          >
            <ClipboardList className="h-3.5 w-3.5 text-[#38BDF8]" />
            BOM ({blueprint.bomItems.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === "spec"}
            onClick={() => {
              setTab("spec");
              setOpen(true);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition",
              tab === "spec" ? "bg-[#1C2D4D] font-semibold text-white" : "text-slate-300 hover:text-white"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#76B900]" />
            Rules ({blueprint.specClauses.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="rounded p-1.5 text-slate-300 hover:bg-[#1A2945] hover:text-white"
          aria-expanded={open}
          aria-label={open ? "Collapse BOM drawer" : "Expand BOM drawer"}
        >
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="max-h-60 overflow-auto">
          {tab === "bom" ? (
            <table className="w-full text-left text-xs">
              <caption className="sr-only">Bill of materials cross-reference for {blueprint.code}</caption>
              <thead className="sticky top-0 bg-[#0A1120] font-mono text-[10px] uppercase tracking-wider text-slate-300">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5">Line</th>
                  <th scope="col" className="px-3.5 py-2.5">Part Number</th>
                  <th scope="col" className="px-3.5 py-2.5">Description</th>
                  <th scope="col" className="px-3.5 py-2.5">Spec Rating</th>
                  <th scope="col" className="px-3.5 py-2.5">Side / Callout</th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">Qty</th>
                  <th scope="col" className="px-3.5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152036]">
                {blueprint.bomItems.map((item) => {
                  const status = getBomStatus(item.lineId);
                  return (
                    <tr
                      key={item.lineId}
                      onMouseEnter={() => onHighlightBBox(item.bboxNorm ?? null, item.boardSide)}
                      onMouseLeave={() => onHighlightBBox(null)}
                      onClick={() => {
                        if (status.findingId) onSelectFinding(status.findingId);
                        else if (item.bboxNorm) onHighlightBBox(item.bboxNorm, item.boardSide);
                      }}
                      className="cursor-pointer transition hover:bg-[#13223E]/80"
                    >
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-300">{item.lineId}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#7DD3FC]">
                        {item.partNumber}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-100">{item.description}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-300">{item.specRating}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-300">
                        {item.boardSide && (
                          <span className="mr-1.5 rounded bg-[#182742] px-1 py-0.5 text-[9px] uppercase text-[#7DD3FC]">
                            {item.boardSide}
                          </span>
                        )}
                        {item.drawingCallout}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-slate-100">
                        {item.qty}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className={cn("inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold", status.style)}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="grid gap-2.5 p-3.5 md:grid-cols-2">
              {blueprint.specClauses.map((clause) => {
                const viol = getClauseViolation(clause.id);
                return (
                  <button
                    key={clause.id}
                    type="button"
                    onClick={() => viol && onSelectFinding(viol.id)}
                    className={cn(
                      "rounded-lg border p-3 text-left text-xs transition",
                      viol
                        ? "border-rose-500/45 bg-rose-950/25 hover:bg-rose-950/40"
                        : "border-[#1F2E4A] bg-[#0D1627]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-white">
                        {clause.id} · {clause.title}
                      </span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[9px] font-bold",
                          viol ? "bg-rose-500/20 text-rose-200" : "bg-[#1A2844] text-slate-200"
                        )}
                      >
                        {viol ? `VIOLATED (${viol.id})` : clause.standard}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{clause.requirement}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
