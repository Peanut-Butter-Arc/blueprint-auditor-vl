"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ClipboardList, ShieldCheck } from "lucide-react";
import type { AuditFinding, BlueprintCase, NormalizedBBox } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BomSpecDrawerProps {
  blueprint: BlueprintCase;
  findings: AuditFinding[];
  onHighlightBBox: (bbox: NormalizedBBox | null) => void;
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
      return { label: "VIOLATION", findingId: related[0].id, style: "bg-rose-500/20 text-rose-300 border-rose-500/40" };
    }
    if (related.some((f) => f.severity === "WARNING")) {
      return { label: "MISMATCH", findingId: related[0].id, style: "bg-amber-500/20 text-amber-300 border-amber-500/40" };
    }
    if (related.some((f) => f.severity === "VERIFIED")) {
      return { label: "VERIFIED", findingId: related[0].id, style: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" };
    }
    return { label: findings.length > 0 ? "MATCH" : "PENDING", findingId: null, style: "bg-slate-800 text-slate-400 border-slate-700" };
  };

  const getClauseViolation = (clauseId: string) =>
    findings.find((f) => f.specClause === clauseId && f.severity !== "VERIFIED");

  return (
    <div className="overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
      <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-3 py-2">
        <div className="flex items-center gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={() => {
              setTab("bom");
              setOpen(true);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition",
              tab === "bom"
                ? "bg-[#1A2844] text-white"
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <ClipboardList className="h-3.5 w-3.5 text-[#38BDF8]" />
            BOM Cross-Reference ({blueprint.bomItems.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("spec");
              setOpen(true);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition",
              tab === "spec"
                ? "bg-[#1A2844] text-white"
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#76B900]" />
            Regulatory Clauses ({blueprint.specClauses.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="rounded p-1 text-slate-400 hover:bg-[#17233B] hover:text-white"
          aria-label={open ? "Collapse drawer" : "Expand drawer"}
        >
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="max-h-60 overflow-auto">
          {tab === "bom" ? (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0A1120] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">Line</th>
                  <th className="px-3 py-2">Part Number</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Spec Rating</th>
                  <th className="px-3 py-2">Callout</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Unit $</th>
                  <th className="px-3 py-2">Audit Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152036]">
                {blueprint.bomItems.map((item) => {
                  const status = getBomStatus(item.lineId);
                  return (
                    <tr
                      key={item.lineId}
                      onMouseEnter={() => onHighlightBBox(item.bboxNorm ?? null)}
                      onMouseLeave={() => onHighlightBBox(null)}
                      onClick={() => {
                        if (status.findingId) onSelectFinding(status.findingId);
                        else if (item.bboxNorm) onHighlightBBox(item.bboxNorm);
                      }}
                      className="cursor-pointer transition hover:bg-[#12203A]/70"
                    >
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                        {item.lineId}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] font-medium text-[#7DD3FC]">
                        {item.partNumber}
                      </td>
                      <td className="px-3 py-2 text-slate-200">{item.description}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-300">
                        {item.specRating}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                        {item.drawingCallout}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-200">
                        {item.qty}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-300">
                        ${item.unitCostUsd.toFixed(2)}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={cn(
                            "inline-block rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold",
                            status.style
                          )}
                        >
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="grid gap-2 p-3 md:grid-cols-2">
              {blueprint.specClauses.map((clause) => {
                const viol = getClauseViolation(clause.id);
                return (
                  <div
                    key={clause.id}
                    onClick={() => viol && onSelectFinding(viol.id)}
                    className={cn(
                      "rounded-lg border p-2.5 text-xs transition",
                      viol
                        ? "cursor-pointer border-rose-500/45 bg-rose-950/25 hover:bg-rose-950/40"
                        : "border-[#1C2A44] bg-[#0D1627]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-white">
                        {clause.id} · {clause.title}
                      </span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[9px] font-bold",
                          viol
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-[#1A2844] text-slate-300"
                        )}
                      >
                        {viol ? `VIOLATED (${viol.id})` : clause.standard}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{clause.requirement}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
