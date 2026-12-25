import type {
  AuditFinding,
  BlueprintCase,
  BlueprintTile,
  KicadDrcSummary,
  NormalizedBBox,
  ToolCallRecord,
} from "@/lib/types";
import { executeEngineeringTool } from "@/lib/engineering/tools";
import {
  isPowerOrMotorNet,
  MOTOR_NET_REGEX,
  type KicadBoardGeometry,
  type KicadNetGeoStats,
} from "./kicadParser";
import { renderKicadPcbToSvg, type RenderedKicadSvg } from "./kicadRenderer";

export interface DeterministicKicadAuditResult {
  rendered: RenderedKicadSvg;
  thinkingStage1: string;
  thinkingStage2: string[];
  thinkingStage3: string;
  toolRecords: ToolCallRecord[];
  findings: AuditFinding[];
  executiveSummary: string;
  costDeltaUsd: number;
}

function inferSpecOverrides(specMarkdown: string): {
  copperOz: number;
  tempRiseC: number;
  powerCurrentA?: number;
  motorCurrentA?: number;
} {
  const copperMatch = /(\d+(?:\.\d+)?)\s*oz\b/i.exec(specMarkdown);
  const dtMatch = /(?:ΔT|dT|temp(?:erature)?\s*rise)\s*[=:]?\s*(\d+(?:\.\d+)?)\s*°?C/i.exec(specMarkdown);
  const pwrAmpMatch = /(?:BAT|VBAT|VIN|power|stall|rail)[^.\n]{0,40}?(\d+(?:\.\d+)?)\s*A\b/i.exec(specMarkdown);
  const motAmpMatch = /(?:motor|M_|phase|H-bridge)[^.\n]{0,40}?(\d+(?:\.\d+)?)\s*A\b/i.exec(specMarkdown);

  return {
    copperOz: copperMatch ? Math.max(0.5, Math.min(4, Number(copperMatch[1]))) : 1.0,
    tempRiseC: dtMatch ? Math.max(5, Math.min(60, Number(dtMatch[1]))) : 10.0,
    powerCurrentA: pwrAmpMatch ? Number(pwrAmpMatch[1]) : undefined,
    motorCurrentA: motAmpMatch ? Number(motAmpMatch[1]) : undefined,
  };
}

function estimateNetCurrentA(
  netName: string,
  overrides: ReturnType<typeof inferSpecOverrides>
): { currentA: number; role: string; netclass: "Power_HighCurrent" | "Motor_Outputs" | "Power_Rail" } {
  if (MOTOR_NET_REGEX.test(netName)) {
    return {
      currentA: overrides.motorCurrentA ?? 1.5,
      role: "Motor / Actuator Output",
      netclass: "Motor_Outputs",
    };
  }
  if (/^(BAT\+|BAT_?\+|VBAT|VIN|VM|VPWR|PWR|POWER|\+?12V|\+?24V|V_IN)/i.test(netName)) {
    return {
      currentA: overrides.powerCurrentA ?? 3.0,
      role: "Primary Power Bus",
      netclass: "Power_HighCurrent",
    };
  }
  if (/^(\+?5V|5V_|VBUS|VSYS|VOUT|V_OUT)/i.test(netName)) {
    return {
      currentA: 1.5,
      role: "5V / Regulated Rail",
      netclass: "Power_Rail",
    };
  }
  if (/^(\+?3V3|\+?3\.3V|VCC|VDD)/i.test(netName)) {
    return {
      currentA: 0.8,
      role: "Logic Supply Rail",
      netclass: "Power_Rail",
    };
  }
  return {
    currentA: 1.0,
    role: "Routed Copper Net",
    netclass: "Power_Rail",
  };
}

function findBestTileForBBox(bbox: NormalizedBBox, tiles: BlueprintTile[]): string {
  const cx = bbox[0] + bbox[2] / 2;
  const cy = bbox[1] + bbox[3] / 2;
  for (const t of tiles) {
    const [tx, ty, tw, th] = t.bboxNorm;
    if (cx >= tx && cx <= tx + tw && cy >= ty && cy <= ty + th) {
      return t.id;
    }
  }
  return tiles[0]?.id || "T1";
}

function buildCompactKicadPromptContext(
  geo: KicadBoardGeometry,
  narrowestNetBBoxesNorm: Record<string, NormalizedBBox>,
  drc?: KicadDrcSummary
): string {
  const lines = [
    `### Auto-Extracted KiCad Board Geometry (${geo.boardDimensionsMm.width}×${geo.boardDimensionsMm.height} mm, ${geo.boardDimensionsMm.layers}-layer)`,
    `- Segments: ${geo.segments.length + geo.arcs.length}, Vias: ${geo.vias.length}, Footprints: ${geo.footprints.length}, Nets: ${geo.netCount}.`,
  ];

  if (drc) {
    lines.push(
      `- Uploaded KiCad DRC JSON: ${drc.errors} errors, ${drc.unconnected} unconnected, ${drc.silkOverlaps} silkscreen overlaps.`
    );
  }

  const powerEntries = Object.entries(geo.netStats)
    .filter(([net]) => isPowerOrMotorNet(net))
    .sort(([, a], [, b]) => a.minMm - b.minMm)
    .slice(0, 12);

  if (powerEntries.length > 0) {
    lines.push(`- Critical Power / Motor Nets with Exact Normalized SVG Bounding Boxes [x,y,w,h]:`);
    for (const [net, stat] of powerEntries) {
      const box = narrowestNetBBoxesNorm[net];
      lines.push(
        `  - \`${net}\`: min=${stat.minMm} mm (${stat.minMil} mil), max=${stat.maxMm} mm (${stat.maxMil} mil), ${stat.segments} segs, layers=[${stat.layers.join(",")}], bboxNorm=[${box ? box.join(", ") : "0.2,0.2,0.2,0.2"}]`
      );
    }
  }

  return lines.join("\n");
}

export function buildKicadLivePromptContext(
  pcbText: string,
  boardCode: string,
  drc?: KicadDrcSummary
): { rendered: RenderedKicadSvg; promptContext: string } {
  const rendered = renderKicadPcbToSvg(pcbText, boardCode);
  return {
    rendered,
    promptContext: buildCompactKicadPromptContext(
      rendered.geometry,
      rendered.narrowestNetBBoxesNorm,
      drc
    ),
  };
}

/**
 * Runs a 100% deterministic, zero-hallucination physics + DRC + BOM audit directly
 * on any uploaded `.kicad_pcb` (with optional DRC JSON and BOM CSV) — works instantaneously
 * even without a Nebius API key!
 */
export function runDeterministicKicadAudit(
  pcbText: string,
  bp: BlueprintCase,
  tiles: BlueprintTile[],
  drc?: KicadDrcSummary
): DeterministicKicadAuditResult {
  const rendered = renderKicadPcbToSvg(pcbText, bp.code);
  const geo = rendered.geometry;
  const overrides = inferSpecOverrides(bp.specMarkdown);

  // Pick candidate power/motor nets (group motor channels cleanly if many share identical widths)
  const allPowerNets = Object.entries(geo.netStats).filter(
    ([net]) => net && net !== "GND" && isPowerOrMotorNet(net)
  );

  // If the board uses non-standard net names, audit the top 4 most-segmented non-GND nets
  const candidates: Array<[string, KicadNetGeoStats]> =
    allPowerNets.length > 0
      ? allPowerNets
      : Object.entries(geo.netStats)
          .filter(([net]) => net && net !== "GND" && net !== "unnamed")
          .sort(([, a], [, b]) => b.segments - a.segments)
          .slice(0, 4);

  // Group motor nets if >2 share the same minimum width so findings stay crisp & high-signal
  const motorCandidates = candidates.filter(([net]) => MOTOR_NET_REGEX.test(net));
  const powerCandidates = candidates.filter(([net]) => !MOTOR_NET_REGEX.test(net));

  // Sort power candidates by narrowest minimum trace width first (worst bottlenecks first!)
  powerCandidates.sort(([, a], [, b]) => a.minMm - b.minMm);

  const selectedNets: Array<{
    displayName: string;
    primaryNet: string;
    stat: KicadNetGeoStats;
    groupedNets: string[];
    bboxNorm: NormalizedBBox;
  }> = [];

  for (const [net, stat] of powerCandidates.slice(0, 4)) {
    selectedNets.push({
      displayName: net,
      primaryNet: net,
      stat,
      groupedNets: [net],
      bboxNorm: rendered.narrowestNetBBoxesNorm[net] ?? [0.2, 0.2, 0.25, 0.25],
    });
  }

  if (motorCandidates.length > 0) {
    motorCandidates.sort(([, a], [, b]) => a.minMm - b.minMm);
    const [worstMotorNet, worstMotorStat] = motorCandidates[0];
    const allMotorNames = motorCandidates.map(([n]) => n);
    selectedNets.push({
      displayName:
        allMotorNames.length > 1
          ? `${allMotorNames[0]}..${allMotorNames[allMotorNames.length - 1]} (${allMotorNames.length} motor nets)`
          : worstMotorNet,
      primaryNet: worstMotorNet,
      stat: worstMotorStat,
      groupedNets: allMotorNames,
      bboxNorm: rendered.narrowestNetBBoxesNorm[worstMotorNet] ?? [0.1, 0.5, 0.25, 0.3],
    });
  }

  const toolRecords: ToolCallRecord[] = [];
  const findings: AuditFinding[] = [];
  const thinkingStage2: string[] = [];

  let findingIdx = 1;

  for (const item of selectedNets) {
    const est = estimateNetCurrentA(item.primaryNet, overrides);
    const layerType =
      item.stat.layers.length > 0 &&
      item.stat.layers.every((l) => l !== "F.Cu" && l !== "B.Cu")
        ? "internal"
        : "external";

    const toolArgs = {
      netName: item.displayName,
      currentA: est.currentA,
      traceWidthMil: item.stat.minMil,
      copperOz: overrides.copperOz,
      tempRiseC: overrides.tempRiseC,
      layerType,
    };

    const t0 = performance.now();
    const result = executeEngineeringTool("verify_pcb_trace_ampacity", toolArgs);
    const durationMs = Math.max(1, Math.round(performance.now() - t0));

    const fid = `F-${String(findingIdx).padStart(2, "0")}`;
    const callId = `call_kicad_${findingIdx}`;
    findingIdx++;

    toolRecords.push({
      id: callId,
      toolName: "verify_pcb_trace_ampacity",
      args: toolArgs,
      result,
      passed: result.passed,
      summary: `${result.metric} vs ${result.limit}`,
      durationMs,
    });

    const minReqMm = Number(((Number(result.raw.minWidthMil) || 0) / 39.37007874).toFixed(2));
    const recWidthMm = Math.max(0.25, Math.ceil(minReqMm * 20) / 20);
    const overload = Number(result.raw.overloadRatio) || 1;
    const severity = result.passed
      ? "VERIFIED"
      : overload >= 1.35 || est.currentA >= 1.5
        ? "CRITICAL"
        : "WARNING";

    thinkingStage2.push(
      `Inspecting native KiCad net ${item.displayName} (${est.role}): extracted minimum copper width ${item.stat.minMm} mm (${item.stat.minMil} mil) across ${item.stat.segments} segments on [${item.stat.layers.join(", ")}]. Running deterministic IPC-2221 ampacity check at ${est.currentA} A (${overrides.copperOz} oz Cu, ΔT=${overrides.tempRiseC}°C)...`
    );

    const tileId = findBestTileForBBox(item.bboxNorm, tiles);
    findings.push({
      id: fid,
      severity,
      category: result.passed ? "IPC-2221 Verified" : "IPC-2221 Copper Bottleneck",
      title: result.passed
        ? `${item.displayName} (${item.stat.minMm} mm / ${item.stat.minMil} mil) passes ${est.currentA} A`
        : `${item.displayName} narrows to ${item.stat.minMm} mm (${item.stat.minMil} mil) — undersized for ${est.currentA} A`,
      drawingCallout: `${item.displayName} · ${item.stat.minMm}–${item.stat.maxMm} mm`,
      tileId,
      bboxNorm: item.bboxNorm,
      specClause: est.netclass === "Motor_Outputs" ? "IPC-2221-MOT" : "IPC-2221-PWR",
      visualEvidence: `Extracted directly from .kicad_pcb (v${geo.formatVersion}): ${item.stat.segments} copper segments on ${item.stat.layers.join("/")}, minimum width ${item.stat.minMm} mm (${item.stat.minMil} mil), maximum ${item.stat.maxMm} mm (${item.stat.maxMil} mil).`,
      calculationProof: result.explanation,
      recommendedAction: result.passed
        ? `Approved — keep netclass '${est.netclass}' ≥ ${item.stat.minMm} mm.`
        : `Assign ${item.groupedNets.join(", ")} to KiCad netclass '${est.netclass}' with track_width ≥ ${recWidthMm.toFixed(2)} mm (${result.raw.minWidthMil} mil) — or download the ready-to-paste KiCad Netclass Patch (.json) below.`,
      toolCallIds: [callId],
    });
  }

  // Optional DRC JSON check
  if (drc) {
    const drcTotalIssues = drc.errors + drc.unconnected;
    const callId = `call_kicad_${findingIdx}`;
    const fid = `F-${String(findingIdx).padStart(2, "0")}`;
    findingIdx++;

    const toolArgs = {
      featureLabel: "KiCad DRC Errors + Unconnected Nets",
      measuredMm: drcTotalIssues,
      limitMm: 0,
      standardRef: "KICAD-DRC-ZERO",
      mode: "max" as const,
    };
    const t0 = performance.now();
    const result = executeEngineeringTool("verify_clearance_dimension", toolArgs);
    const durationMs = Math.max(1, Math.round(performance.now() - t0));

    toolRecords.push({
      id: callId,
      toolName: "verify_clearance_dimension",
      args: toolArgs,
      result,
      passed: result.passed && drc.silkOverlaps === 0,
      summary: `${drc.errors} errors, ${drc.unconnected} unconnected, ${drc.silkOverlaps} silk`,
      durationMs,
    });

    thinkingStage2.push(
      `Cross-checking uploaded KiCad DRC JSON: ${drc.errors} errors, ${drc.unconnected} unconnected nets, ${drc.silkOverlaps} silkscreen overlaps (${drc.benignLibWarnings} benign library warnings).`
    );

    const severity =
      drcTotalIssues > 0 ? "CRITICAL" : drc.silkOverlaps > 0 ? "WARNING" : "VERIFIED";
    findings.push({
      id: fid,
      severity,
      category: "KiCad DRC Verification",
      title:
        severity === "VERIFIED"
          ? "KiCad DRC clean: 0 errors, 0 unconnected, 0 silkscreen overlaps"
          : severity === "CRITICAL"
            ? `KiCad DRC reports ${drc.errors} errors and ${drc.unconnected} unconnected nets`
            : `KiCad DRC clean on copper, ${drc.silkOverlaps} silkscreen overlap warnings`,
      drawingCallout: `DRC · ${drc.errors} err / ${drc.unconnected} unconn / ${drc.silkOverlaps} silk`,
      tileId: tiles[0]?.id || "T1",
      bboxNorm: [0.06, 0.09, 0.24, 0.16],
      specClause: "KICAD-DRC",
      visualEvidence:
        drc.sampleViolations && drc.sampleViolations.length > 0
          ? drc.sampleViolations.slice(0, 3).join(" | ")
          : `Parsed uploaded KiCad DRC report: ${drc.errors} errors, ${drc.unconnected} unconnected, ${drc.silkOverlaps} silk_overlap.`,
      calculationProof: result.explanation,
      recommendedAction:
        severity === "VERIFIED"
          ? "DRC check passed cleanly."
          : "Resolve reported DRC clearance/unconnected items in KiCad before Gerber export.",
      toolCallIds: [callId],
    });
  }

  // Optional BOM CSV reconciliation check
  let costDeltaUsd = 0;
  if (bp.bomItems.length > 0 && geo.footprints.length > 0) {
    const bomTotalQty = bp.bomItems.reduce((sum, item) => sum + item.qty, 0);
    // Count non-mounting-hole footprints roughly
    const activeFootprints = geo.footprints.filter(
      (fp) => !/^(H\d+|MH\d+|FID\d+|TP\d+|LOGO)/i.test(fp.ref)
    ).length;

    const callId = `call_kicad_${findingIdx}`;
    const fid = `F-${String(findingIdx).padStart(2, "0")}`;
    findingIdx++;

    const avgUnitCost =
      bp.bomItems.reduce((acc, i) => acc + i.unitCostUsd, 0) / Math.max(1, bp.bomItems.length);
    const toolArgs = {
      partNumber: `${bp.code}-BOM`,
      drawingCallout: `${activeFootprints} PCB Footprints vs ${bomTotalQty} BOM Qty`,
      drawingCount: activeFootprints,
      bomQty: bomTotalQty,
      unitCostUsd: Number(avgUnitCost.toFixed(2)),
    };
    const t0 = performance.now();
    const result = executeEngineeringTool("verify_bom_reconciliation", toolArgs);
    const durationMs = Math.max(1, Math.round(performance.now() - t0));

    if (typeof result.raw.costDeltaUsd === "number" && result.raw.costDeltaUsd > 0) {
      costDeltaUsd = result.raw.costDeltaUsd;
    }

    toolRecords.push({
      id: callId,
      toolName: "verify_bom_reconciliation",
      args: toolArgs,
      result,
      passed: result.passed,
      summary: `${result.metric}`,
      durationMs,
    });

    thinkingStage2.push(
      `Reconciling uploaded BOM CSV (${bomTotalQty} total part qty across ${bp.bomItems.length} lines) against ${activeFootprints} placed non-fiducial PCB footprints in .kicad_pcb.`
    );

    findings.push({
      id: fid,
      severity: result.passed ? "VERIFIED" : "WARNING",
      category: "BOM vs PCB Footprint Audit",
      title: result.passed
        ? `BOM quantity (${bomTotalQty}) matches placed PCB footprints (${activeFootprints}) 1:1`
        : `BOM count (${bomTotalQty}) differs from placed PCB footprints (${activeFootprints})`,
      drawingCallout: `BOM: ${bomTotalQty} vs PCB: ${activeFootprints} FPs`,
      tileId: tiles[tiles.length - 1]?.id || "T6",
      bboxNorm: [0.68, 0.72, 0.25, 0.18],
      specClause: "PROC-BOM-PCB",
      visualEvidence: `PCB contains ${geo.footprints.length} total footprints (${activeFootprints} component designators excluding mounting holes/fiducials) vs ${bomTotalQty} total units in uploaded BOM CSV.`,
      calculationProof: result.explanation,
      recommendedAction: result.passed
        ? "BOM and PCB population counts match cleanly."
        : "Verify DNI/through-hole exclusions or update BOM CSV so procurement matches placed footprints.",
      toolCallIds: [callId],
    });
  }

  const critCount = findings.filter((f) => f.severity === "CRITICAL").length;
  const warnCount = findings.filter((f) => f.severity === "WARNING").length;

  const thinkingStage1 = `Parsed native KiCad .kicad_pcb (v${geo.formatVersion}) directly in TypeScript: ${geo.boardDimensionsMm.width}×${geo.boardDimensionsMm.height} mm (${geo.boardDimensionsMm.areaMm2} mm²), ${geo.segments.length + geo.arcs.length} copper segments, ${geo.vias.length} vias, ${geo.netCount} nets, ${geo.footprints.length} footprints. Auto-rendered vector copper SVG & queued ${selectedNets.length} power/motor nets for IPC-2221 verification (${overrides.copperOz} oz Cu, ΔT=${overrides.tempRiseC}°C).`;

  const thinkingStage3 =
    critCount > 0
      ? `Deterministic physics audit completed on ${bp.code}: detected ${critCount} CRITICAL copper ampacity violation(s) and ${warnCount} warning(s) directly from real .kicad_pcb copper geometry. Export the KiCad Netclass Patch (.json) on each critical finding before ordering PCBs.`
      : warnCount > 0
        ? `Deterministic physics audit completed on ${bp.code}: all checked power/motor copper traces passed IPC-2221; ${warnCount} minor warning(s) flagged for review.`
        : `Deterministic physics audit completed on ${bp.code}: every audited power/motor trace, DRC check, and BOM reconciliation passed cleanly (100/100 APPROVED).`;

  const executiveSummary =
    critCount > 0
      ? `HOLD FABRICATION — Direct .kicad_pcb geometry audit on ${bp.code} (${geo.boardDimensionsMm.width}×${geo.boardDimensionsMm.height} mm) caught ${critCount} CRITICAL IPC-2221 copper trace bottleneck(s)${warnCount > 0 ? ` and ${warnCount} warning(s)` : ""}. Use the interactive What-If simulator (1 oz ↔ 2 oz Cu, ΔT 10 ↔ 20°C) and Download KiCad Netclass Patch (.json) on each flagged finding.`
      : warnCount > 0
        ? `APPROVED WITH WARNINGS — All audited copper traces on ${bp.code} (${geo.boardDimensionsMm.width}×${geo.boardDimensionsMm.height} mm) pass IPC-2221, with ${warnCount} minor warning(s) to verify before release.`
        : `APPROVED FOR FABRICATION — Direct .kicad_pcb audit on ${bp.code} (${geo.boardDimensionsMm.width}×${geo.boardDimensionsMm.height} mm) verified all power/motor nets pass IPC-2221 with zero critical issues.`;

  // Sort findings & matching thinking traces so CRITICAL bottlenecks always appear first (F-01, F-02, ...)
  const severityOrder: Record<AuditFinding["severity"], number> = {
    CRITICAL: 0,
    WARNING: 1,
    VERIFIED: 2,
  };
  const indexed = findings.map((f, idx) => ({
    finding: f,
    tool: toolRecords[idx],
    thought: thinkingStage2[idx],
  }));
  indexed.sort((a, b) => severityOrder[a.finding.severity] - severityOrder[b.finding.severity]);

  const sortedFindings: AuditFinding[] = [];
  const sortedTools: ToolCallRecord[] = [];
  const sortedThoughts: string[] = [];
  for (let i = 0; i < indexed.length; i++) {
    const newId = `F-${String(i + 1).padStart(2, "0")}`;
    sortedFindings.push({ ...indexed[i].finding, id: newId });
    if (indexed[i].tool) sortedTools.push(indexed[i].tool);
    if (indexed[i].thought) sortedThoughts.push(indexed[i].thought);
  }

  return {
    rendered,
    thinkingStage1,
    thinkingStage2: sortedThoughts,
    thinkingStage3,
    toolRecords: sortedTools,
    findings: sortedFindings,
    executiveSummary,
    costDeltaUsd,
  };
}
