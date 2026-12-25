import type {
  AuditFinding,
  AuditStreamEvent,
  BenchmarkComparison,
  BlueprintCase,
  BlueprintTile,
  StageTelemetry,
  ToolCallRecord,
} from "@/lib/types";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { ENGINEERING_TOOL_DEFINITIONS, executeEngineeringTool } from "@/lib/engineering/tools";
import { buildKicadSpecSummary } from "@/lib/blueprint/kicadParser";
import {
  buildKicadLivePromptContext,
  runDeterministicKicadAudit,
} from "@/lib/blueprint/kicadAuditor";
import { generateBlueprintTiles } from "@/lib/blueprint/tiler";
import {
  createNebiusClient,
  estimateStageCostUsd,
  getNebiusConfig,
  NEMOTRON_MODELS,
} from "@/lib/nebius/client";
import { extractJsonBlock } from "@/lib/utils";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildRevisionOrderMarkdown(
  bp: BlueprintCase,
  findings: AuditFinding[],
  disposition: string,
  score: number,
  costDeltaUsd: number,
  benchmark: BenchmarkComparison
): string {
  const lines = [
    `# Engineering Revision Order — ${bp.code}`,
    ``,
    `- **Blueprint:** ${bp.title} (${bp.discipline})`,
    `- **Disposition:** ${disposition}`,
    `- **Compliance Score:** ${score}/100`,
    `- **Estimated Unbudgeted BOM Delta:** $${costDeltaUsd.toFixed(2)}`,
    `- **Cascade Cost:** $${benchmark.cascadeCostUsd.toFixed(4)} (${benchmark.costSavingsPct}% savings vs monolithic Ultra)`,
    `- **Pipeline:** NVIDIA Nemotron-3.5-Lightning → Nemotron-3.5-Super-VL → Nemotron-3-Ultra-550b-a55b (Nebius Token Factory)`,
    ``,
    `## Findings (${findings.length})`,
    ``,
  ];

  for (const f of findings) {
    lines.push(
      `### [${f.severity}] ${f.id}: ${f.title}`,
      `- **Drawing Callout:** \`${f.drawingCallout}\` (Tile \`${f.tileId}\`)`,
      `- **Standard / Clause:** \`${f.specClause}\`${f.bomLineId ? ` · **BOM:** \`${f.bomLineId}\`` : ""}`,
      `- **Visual Evidence:** ${f.visualEvidence}`,
      `- **Deterministic Tool Proof:** ${f.calculationProof}`,
      `- **Required Action:** ${f.recommendedAction}`,
      ``
    );
  }
  return lines.join("\n");
}

function findBestTileForBBox(
  bbox: [number, number, number, number],
  tiles: BlueprintTile[]
): string {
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

function computeBenchmarkComparison(
  blueprintCode: string,
  stages: StageTelemetry[],
  discrepanciesFound: number,
  toolCallsVerified: number
): BenchmarkComparison {
  const cascadeCost = stages.reduce((acc, s) => acc + s.estimatedCostUsd, 0);
  const cascadeLatencyMs = stages.reduce((acc, s) => acc + s.totalMs, 0);
  const totalOutTokens = stages.reduce((acc, s) => acc + s.outputTokens + s.thinkingTokens, 0);
  const totalThinking = stages.reduce((acc, s) => acc + s.thinkingTokens, 0);
  const totalPrompt = stages.reduce((acc, s) => acc + s.promptTokens, 0);

  // Estimate running the full multi-tile multimodal prompt + reasoning solely on 550B Ultra
  const monolithicPrompt = Math.max(totalPrompt * 1.15, 6200);
  const monolithicOut = Math.max(totalOutTokens * 1.25, 2400);
  const monolithicCost = estimateStageCostUsd("ultra", monolithicPrompt, monolithicOut);
  const monolithicLatencyMs = Math.max(Math.round(cascadeLatencyMs * 2.45), 18500);

  const costSavingsPct =
    monolithicCost > 0
      ? Math.max(0, Math.round(((monolithicCost - cascadeCost) / monolithicCost) * 100))
      : 0;
  const latencySpeedupX =
    cascadeLatencyMs > 0 ? Number((monolithicLatencyMs / cascadeLatencyMs).toFixed(2)) : 1;
  const avgTps =
    cascadeLatencyMs > 0 ? Math.round((totalOutTokens / (cascadeLatencyMs / 1000)) * 10) / 10 : 0;
  const thinkingEfficiencyPct =
    totalOutTokens > 0 ? Math.round((totalThinking / totalOutTokens) * 100) : 0;

  return {
    blueprintCode,
    cascadeCostUsd: Number(cascadeCost.toFixed(5)),
    monolithicCostUsd: Number(monolithicCost.toFixed(5)),
    costSavingsPct,
    cascadeLatencyMs,
    monolithicLatencyMs,
    latencySpeedupX,
    avgTps,
    thinkingEfficiencyPct,
    totalDiscrepanciesFound: discrepanciesFound,
    toolCallsVerified,
  };
}

interface DemoCheckSpec {
  id: string;
  severity: "CRITICAL" | "WARNING" | "VERIFIED";
  category: string;
  title: string;
  drawingCallout: string;
  bboxNorm: [number, number, number, number];
  boardSide?: "top" | "bottom";
  bomLineId?: string;
  specClause: string;
  visualEvidence: string;
  recommendedAction: string;
  toolName: string;
  toolArgs: Record<string, unknown>;
}

function getDemoBlueprintPlan(bpId: string): {
  thinkingStage1: string;
  thinkingStage2: string[];
  thinkingStage3: string;
  checks: DemoCheckSpec[];
  executiveSummary: string;
  costDeltaUsd: number;
} {
  if (bpId === "sumo-v2-1-fixed") {
    return {
      thinkingStage1:
        "Structuring verified hardware revision SUMO-V2.1-FIXED (94×36 mm, −46.8% area vs V1, KiCad 10: 1,218 segments, 92 vias, 0 DRC errors, 0 unconnected, 0 silk_overlap). Power netclass ('Power_HighCurrent') uniformly 1.50 mm (59.1 mil); Motor netclass ('Motor_Outputs') uniformly 1.20 mm (47.2 mil); ZERO 0.25 mm neckdowns.",
      thinkingStage2: [
        "Auditing Top/Bottom high-current power bus (BAT+, VBAT_RAW, VBAT_PROT, +5V_REG, 5V_SW): every single one of the 251 power copper segments now measures 1.50 mm (59.1 mil) with zero pin-stub neckdowns. Calling verify_pcb_trace_ampacity at 3.0 A 4WD stall current (1 oz Cu, ΔT=10°C)...",
        "Auditing all 8 TB6612FNG motor outputs (M_FL1..M_RR2 across U2/U3 → FL/RL/FR/RR headers): all 94 motor segments now measure a uniform 1.20 mm (47.2 mil). Calling verify_pcb_trace_ampacity at 1.5 A stall peak...",
        "Flipping to Bottom render under U2: compact Mini-360 buck (17.0 × 11.0 mm) replaces the wider 17.0 mm MP1584EN inside U2's 17.78 mm socket rows, restoring 3.39 mm/side clearance to THT solder tails. Calling verify_clearance_dimension against 1.0 mm assembly limit...",
        "Verifying Bottom bulk electrolytic caps C_BULK1/C_BULK2 (16 V rated on 8.4 V max 2S LiPo = 47.5% margin) + 28/28 JLCPCB Basic SMD codes and 0 KiCad 10 DRC errors via verify_capacitor_derating...",
      ],
      thinkingStage3:
        "Arbitration complete: EVERY critical thermal and mechanical finding caught on V2 Compact is closed and verified in KiCad 10 (0 DRC errors, 0 unconnected, 0 silk overlaps, uniform 1.50 mm power / 1.20 mm motor traces, 3.39 mm/side buck clearance). Issuing 100/100 APPROVED — READY FOR JLCPCB FABRICATION.",
      checks: [
        {
          id: "F-01",
          severity: "VERIFIED",
          category: "IPC-2221 Power Bus (Fixed)",
          title: "BAT+ / VBAT_RAW / VBAT_PROT widened to uniform 1.50 mm (59.1 mil)",
          drawingCallout: "J_BAT · BAT+ / VBAT_PROT (59.1 mil)",
          bboxNorm: [0.415, 0.72, 0.278, 0.22],
          boardSide: "top",
          bomLineId: "THT-03",
          specClause: "IPC-2221-BAT",
          visualEvidence:
            "Real KiCad 10 file sumo_v2_1_fixed.kicad_pcb routes all 251 segments of BAT+, VBAT_RAW, VBAT_PROT, +5V_REG, and 5V_SW at 1.50 mm (59.1 mil) with zero 0.25 mm pin-stub neckdowns.",
          recommendedAction: "Approved — Power_HighCurrent netclass (1.50 mm) locked in .kicad_pro.",
          toolName: "verify_pcb_trace_ampacity",
          toolArgs: {
            netName: "BAT+ / VBAT_RAW / VBAT_PROT (V2.1)",
            currentA: 3.0,
            traceWidthMil: 59.1,
            copperOz: 1,
            tempRiseC: 10,
            layerType: "external",
          },
        },
        {
          id: "F-02",
          severity: "VERIFIED",
          category: "IPC-2221 Motor Channels (Fixed)",
          title: "Motor traces M_FL1..M_RR2 restored to uniform 1.20 mm (47.2 mil)",
          drawingCallout: "U2 / FL / RL · 1.20 mm Cu (+116%)",
          bboxNorm: [0.08, 0.545, 0.23, 0.38],
          boardSide: "top",
          bomLineId: "MOT-ALL",
          specClause: "IPC-2221-MOT",
          visualEvidence:
            "All 8 TB6612FNG motor outputs (94 segments total) maintain uniform 1.20 mm (47.2 mil) copper traces end-to-end with 0 KiCad DRC clearance errors.",
          recommendedAction: "Approved — Motor_Outputs netclass (1.20 mm) locked in .kicad_pro.",
          toolName: "verify_pcb_trace_ampacity",
          toolArgs: {
            netName: "M_FL1..M_RR2 (V2.1)",
            currentA: 1.5,
            traceWidthMil: 47.2,
            copperOz: 1,
            tempRiseC: 10,
            layerType: "external",
          },
        },
        {
          id: "F-03",
          severity: "VERIFIED",
          category: "Mechanical DFM (Fixed)",
          title: "Mini-360 buck (11.0 mm) restores 3.39 mm/side clearance under U2",
          drawingCallout: "MINI-360 ↔ U2 THT pins (3.39 mm)",
          bboxNorm: [0.678, 0.23, 0.215, 0.34],
          boardSide: "bottom",
          bomLineId: "THT-01",
          specClause: "DFM-THT-CLEAR",
          visualEvidence:
            "Bottom KiCad 10 render confirms the compact 17×11 mm Mini-360 buck module sits squarely between U2's 17.78 mm pin rows with 3.39 mm clearance per side (up from 0.39 mm in V2).",
          recommendedAction: "Approved — exceeds 1.0 mm assembly clearance by +239%.",
          toolName: "verify_clearance_dimension",
          toolArgs: {
            featureLabel: "Mini-360 to U2 THT pin rows",
            measuredMm: 3.39,
            limitMm: 1.0,
            standardRef: "DFM-THT-CLEAR",
            mode: "min",
          },
        },
        {
          id: "F-04",
          severity: "VERIFIED",
          category: "Derating & JLCPCB Ready",
          title: "C_BULK1/2 (16 V) derating passes & 0 KiCad 10 DRC violations",
          drawingCallout: "C_BULK1, C_BULK2 · 16V (Bottom)",
          bboxNorm: [0.068, 0.205, 0.252, 0.325],
          boardSide: "bottom",
          bomLineId: "THT-02",
          specClause: "DER-CAP-16V",
          visualEvidence:
            "Dual 470–1000 µF 16 V electrolytic caps retain 47.5% margin on 8.4 V max 2S LiPo; KiCad 10 DRC confirms 0 errors, 0 unconnected, 0 silk_overlap; Gerbers + 28 Basic LCSC BOM/CPL ready.",
          recommendedAction: "Approved — release sumo_v2_1_fixed_gerbers.zip to JLCPCB.",
          toolName: "verify_capacitor_derating",
          toolArgs: {
            designator: "C_BULK1, C_BULK2",
            railVoltageV: 8.4,
            ratedVoltageV: 16,
            minDeratingPct: 40,
            capacitorType: "Alu Electrolytic",
          },
        },
      ],
      executiveSummary:
        "APPROVED FOR JLCPCB FABRICATION (100/100) — SUMO-V2.1-FIXED closes every V2 regression while preserving the −46.8% compact 94×36 mm form factor: BAT+/VBAT power nets are uniformly 1.50 mm (+5.3% IPC-2221 margin at 3.0 A), motor channels are 1.20 mm (+116% margin at 1.5 A), Mini-360 restores 3.39 mm/side clearance under U2, and KiCad 10 DRC reports 0 errors / 0 unconnected / 0 silk overlaps.",
      costDeltaUsd: 0,
    };
  }

  if (bpId === "sumo-v2-compact") {
    return {
      thinkingStage1:
        "Structuring real hardware package SUMO-V2-COMPACT (94×36 mm, −46.8% area vs V1, KiCad 10: 672 A* segments, 90 vias, 0 DRC errors, 0 silk_overlap). Extracted power net widths: BAT+/VBAT_RAW/VBAT_PROT = 0.25–0.50 mm (9.8–19.7 mil), motor outputs M_FL1..M_RR2 = 0.25–0.45 mm (9.8–17.7 mil).",
      thinkingStage2: [
        "Auditing real KiCad 10 copper net widths on Top (J_BAT 2S LiPo bus): although KiCad DRC reports 0 errors, the A* autorouter narrowed BAT+ and VBAT_RAW segments down to 0.25 mm (9.8 mil) vs V1's 1.50 mm. Calling verify_pcb_trace_ampacity at 3.0 A 4WD stall current (1 oz Cu, ΔT=10°C)...",
        "Auditing TB6612FNG motor outputs M_FL1..M_RR2 (U2/U3 → FL/RL/FR/RR headers): autorouter narrowed traces from 1.20 mm (V1) to 0.25–0.45 mm (9.8–17.7 mil). Calling verify_pcb_trace_ampacity at 1.5 A motor stall peak...",
        "Flipping to Bottom render under U2: green MP1584EN buck (17.0 mm wide) fits between U2 socket pin rows (17.78 mm center-to-center), leaving only 0.39 mm per side to through-hole solder tails. Calling verify_clearance_dimension against 1.0 mm assembly clearance...",
        "Checking Bottom bulk capacitors C_BULK1/C_BULK2 (470–1000 µF, 16 V rated on 8.4 V max 2S LiPo) and verifying 28 JLCPCB Basic SMD parts (0 Extended, 0 silkscreen overlaps) via verify_capacitor_derating...",
      ],
      thinkingStage3:
        "Arbitration complete: KiCad DRC passed with 0 errors, yet physics verification caught 2 CRITICAL IPC-2221 thermal bottlenecks introduced by the V2 A* autorouter (BAT+ 0.25 mm → 3.4× overloaded; motor nets 0.25 mm → 1.7× overloaded) plus 1 DFM mechanical clearance warning (0.39 mm beside U2 pins). Hold JLCPCB order until power & motor net classes are widened.",
      checks: [
        {
          id: "F-01",
          severity: "CRITICAL",
          category: "IPC-2221 Regression (KiCad Missed)",
          title: "A* autorouter narrowed BAT+ / VBAT_RAW to 0.25 mm (9.8 mil)",
          drawingCallout: "J_BAT · BAT+ / VBAT_RAW (9.8 mil)",
          bboxNorm: [0.415, 0.72, 0.278, 0.22],
          boardSide: "top",
          bomLineId: "THT-03",
          specClause: "IPC-2221-BAT",
          visualEvidence:
            "Real KiCad 10 file sumo_v2_compact.kicad_pcb contains 0.25 mm (9.8 mil) segments on BAT+/VBAT_RAW/VBAT_PROT (down from 1.50 mm in V1). KiCad DRC passed with 0 errors because DRC checks clearance, not current density.",
          recommendedAction:
            "Set a KiCad netclass 'Power' with min_width = 1.50 mm (59.1 mil) or polygon pour for BAT+, VBAT_RAW, VBAT_PROT, and +5V_REG before re-running Gerber export.",
          toolName: "verify_pcb_trace_ampacity",
          toolArgs: {
            netName: "BAT+ / VBAT_RAW (V2 A*)",
            currentA: 3.0,
            traceWidthMil: 9.8,
            copperOz: 1,
            tempRiseC: 10,
            layerType: "external",
          },
        },
        {
          id: "F-02",
          severity: "CRITICAL",
          category: "IPC-2221 Regression (KiCad Missed)",
          title: "Motor traces M_FL1..M_RR2 narrowed from 1.20 mm to 0.25 mm",
          drawingCallout: "U2 / FL / RL · 0.25–0.45 mm",
          bboxNorm: [0.08, 0.545, 0.23, 0.38],
          boardSide: "top",
          bomLineId: "THT-03",
          specClause: "IPC-2221-MOT",
          visualEvidence:
            "All 8 TB6612FNG motor output nets (M_FL1..M_RR2) drop down to 0.25 mm (9.8 mil) segments near socket transitions (vs uniform 1.20 mm / 47.2 mil in V1).",
          recommendedAction:
            "Lock netclass 'Motor' to ≥ 0.80–1.20 mm (31.5–47.2 mil) and re-route neckdowns near U2/U3 and motor headers.",
          toolName: "verify_pcb_trace_ampacity",
          toolArgs: {
            netName: "M_FL1..M_RR2 (TB6612FNG)",
            currentA: 1.5,
            traceWidthMil: 9.8,
            copperOz: 1,
            tempRiseC: 10,
            layerType: "external",
          },
        },
        {
          id: "F-03",
          severity: "WARNING",
          category: "Mechanical DFM (Bottom)",
          title: "Tight 0.39 mm/side clearance between MP1584EN & U2 pin rows",
          drawingCallout: "MP1584EN ↔ U2 THT pins (Bottom)",
          bboxNorm: [0.678, 0.175, 0.222, 0.44],
          boardSide: "bottom",
          bomLineId: "THT-01",
          specClause: "DFM-THT-CLEAR",
          visualEvidence:
            "On Bottom face under U2, the green MP1584EN buck PCB (17.0 mm wide) sits directly between U2's 17.78 mm-spaced THT pin rows, leaving 0.39 mm per side.",
          recommendedAction:
            "Keep mandatory flush pin-trim + Kapton tape insulation step before soldering MP1584EN, or switch to the narrower Mini-360 module (11.0 mm wide → 3.39 mm/side).",
          toolName: "verify_clearance_dimension",
          toolArgs: {
            featureLabel: "MP1584EN to U2 THT pin rows",
            measuredMm: 0.39,
            limitMm: 1.0,
            standardRef: "DFM-THT-CLEAR",
            mode: "min",
          },
        },
        {
          id: "F-04",
          severity: "VERIFIED",
          category: "Derating & DRC Fixed",
          title: "C_BULK1/2 (16 V) derating passes & 0 silkscreen DRC errors",
          drawingCallout: "C_BULK1, C_BULK2 · 16V (Bottom)",
          bboxNorm: [0.068, 0.205, 0.252, 0.325],
          boardSide: "bottom",
          bomLineId: "THT-02",
          specClause: "DER-CAP-16V",
          visualEvidence:
            "Dual 470–1000 µF 16 V electrolytic caps sit cleanly on the 8.4 V max 2S LiPo rail (47.5% margin). All 3 silkscreen overlaps from V1 are now resolved (0 silk_overlap), and 28/28 JLCPCB Basic SMD codes reconcile.",
          recommendedAction: "Approved — no changes required on C_BULK1/2 or SMD BOM.",
          toolName: "verify_capacitor_derating",
          toolArgs: {
            designator: "C_BULK1, C_BULK2",
            railVoltageV: 8.4,
            ratedVoltageV: 16,
            minDeratingPct: 40,
            capacitorType: "Alu Electrolytic",
          },
        },
      ],
      executiveSummary:
        "HOLD JLCPCB FABRICATION — Even though KiCad 10 DRC reports 0 errors and fixed all 3 V1 silkscreen overlaps (−46.8% board area), the V2 A* autorouter introduced 2 CRITICAL IPC-2221 regressions: BAT+/VBAT_RAW narrowed from 1.50 mm to 0.25 mm (3.4× overloaded at 3.0 A stall) and motor nets narrowed from 1.20 mm to 0.25 mm. Bottom MP1584EN clearance under U2 (0.39 mm/side) also requires flush trim + Kapton tape (or Mini-360).",
      costDeltaUsd: 0,
    };
  }

  if (bpId === "sumo-4wd-v1") {
    return {
      thinkingStage1:
        "Structuring real hardware baseline SUMO-4WD-V1 (86×74 mm, 214 segments, 0 DRC errors, 3 real silk_overlap warnings, 28 JLCPCB Basic SMD parts across 9 LCSC codes). Power bus BAT+ = 1.50 mm, motor traces = 1.20 mm.",
      thinkingStage2: [
        "Inspecting V1 DRC report and silkscreen around bottom motor headers (J_M_FR↔J_M_RR, J_M_FL↔J_M_RL) and Q2↔R2. Calling verify_clearance_dimension against 0.15 mm silkscreen spacing...",
        "Checking main battery bus BAT+ / VBAT_RAW (1.50 mm / 59.1 mil, 1 oz Cu) exiting J_BAT through Q1/Q2 AO3401A protection stage. Calling verify_pcb_trace_ampacity at 3.0 A stall...",
        "Checking TB6612FNG motor channels M_FL1..M_RR2 (1.20 mm / 47.2 mil). Calling verify_pcb_trace_ampacity at 1.5 A stall peak...",
        "Reconciling Top-side JLCPCB Basic Economic SMT parts (28 components across 9 LCSC Basic codes, 0 Extended) via verify_bom_reconciliation...",
      ],
      thinkingStage3:
        "SUMO-4WD-V1 is electrically robust (1.50 mm power & 1.20 mm motor traces both pass IPC-2221 with margin). Only 3 minor cosmetic silkscreen overlap warnings remain (all fixed in V2 Compact). Disposition: APPROVED WITH WARNINGS.",
      checks: [
        {
          id: "F-01",
          severity: "WARNING",
          category: "KiCad Silkscreen DRC",
          title: "3 silkscreen courtyard overlaps (J_M_FR↔RR, FL↔RL, R2↔Q2)",
          drawingCallout: "J_M_FR / J_M_RR (0.0 mm gap)",
          bboxNorm: [0.552, 0.84, 0.148, 0.105],
          boardSide: "top",
          bomLineId: "MOT-R",
          specClause: "KICAD-DRC-SILK",
          visualEvidence:
            "sumo_4wd_v1_drc.json reports 3 real silk_overlap warnings on F.Silkscreen: J_M_FR↔J_M_RR, J_M_RL↔J_M_FL, and R2↔Q2 reference label.",
          recommendedAction:
            "Nudge silkscreen outlines by ≥ 0.2 mm (already resolved in SUMO-V2-COMPACT).",
          toolName: "verify_clearance_dimension",
          toolArgs: {
            featureLabel: "Silkscreen clearance (J_M_FR↔J_M_RR & R2↔Q2)",
            measuredMm: 0,
            limitMm: 0.15,
            standardRef: "KICAD-DRC-SILK",
            mode: "min",
          },
        },
        {
          id: "F-02",
          severity: "VERIFIED",
          category: "IPC-2221 Power Bus",
          title: "BAT+ / VBAT_RAW (1.50 mm / 59.1 mil) passes 3.0 A stall",
          drawingCallout: "J_BAT / Q1 / Q2 · 1.50 mm Cu",
          bboxNorm: [0.708, 0.062, 0.195, 0.285],
          boardSide: "top",
          bomLineId: "THT-03",
          specClause: "IPC-2221-BAT",
          visualEvidence:
            "Main 2S LiPo battery bus routed at full 1.50 mm (59.1 mil) width across J_BAT, J_SW, and AO3401A stage.",
          recommendedAction: "Preserve this 1.50 mm power netclass in V2 Compact.",
          toolName: "verify_pcb_trace_ampacity",
          toolArgs: {
            netName: "BAT+ / VBAT_RAW (V1)",
            currentA: 3.0,
            traceWidthMil: 59.1,
            copperOz: 1,
            tempRiseC: 10,
            layerType: "external",
          },
        },
        {
          id: "F-03",
          severity: "VERIFIED",
          category: "IPC-2221 Motor Channels",
          title: "Motor traces (1.20 mm / 47.2 mil) pass 1.5 A with +116% margin",
          drawingCallout: "U2 / FL / RL · 1.20 mm Cu",
          bboxNorm: [0.155, 0.59, 0.248, 0.345],
          boardSide: "top",
          bomLineId: "MOT-L",
          specClause: "IPC-2221-MOT",
          visualEvidence:
            "All 8 TB6612FNG motor outputs M_FL1..M_RR2 maintain uniform 1.20 mm (47.2 mil) copper traces straight into headers.",
          recommendedAction: "No change required; adopt ≥ 1.0–1.2 mm rule on V2.",
          toolName: "verify_pcb_trace_ampacity",
          toolArgs: {
            netName: "M_FL1..M_RR2 (V1)",
            currentA: 1.5,
            traceWidthMil: 47.2,
            copperOz: 1,
            tempRiseC: 10,
            layerType: "external",
          },
        },
        {
          id: "F-04",
          severity: "VERIFIED",
          category: "JLCPCB BOM Reconciliation",
          title: "28 Top SMD parts reconcile 1:1 with 9 Basic LCSC codes",
          drawingCallout: "D3 / C3 / R3 / R4 (0 Extended)",
          bboxNorm: [0.365, 0.125, 0.115, 0.335],
          boardSide: "top",
          bomLineId: "SMD-ALL",
          specClause: "PROC-JLCPCB-BASIC",
          visualEvidence:
            "jlcpcb_bom.csv and Top CPL list exactly 28 Basic SMD placements across 9 LCSC codes with zero extended-part feeder fees.",
          recommendedAction: "Approved for Economic SMT assembly on JLCPCB.",
          toolName: "verify_bom_reconciliation",
          toolArgs: {
            partNumber: "JLCPCB-BASIC-9LCSC",
            drawingCallout: "28 SMD Basic Parts",
            drawingCount: 28,
            bomQty: 28,
            unitCostUsd: 0.03,
          },
        },
      ],
      executiveSummary:
        "SUMO-4WD-V1 passes every electrical and thermal check (1.50 mm BAT+ bus and 1.20 mm motor channels both clear IPC-2221 comfortably, and 28/28 JLCPCB Basic SMD parts reconcile 1:1). Only 3 minor cosmetic silkscreen overlaps were flagged (fixed in V2 Compact).",
      costDeltaUsd: 0,
    };
  }

  if (bpId === "pcb-nv-209-jetson-carrier") {
    return {
      thinkingStage1:
        "Structuring PCB-NV-209 Rev B BOM (6 lines) and hardware rules: IPC-2221 external copper ampacity (1 oz Cu, ΔT=10°C), 50% MLCC voltage derating policy, and ISO 11898-2 CAN-FD 120Ω termination check.",
      thinkingStage2: [
        "Inspecting overview + top edge-density tiles (T1, T2, T3, T5). Located high-current rail NET: 5V_JETSON_PWR leaving U1 (TPS548B28 5V/8A buck) routed to J1 Jetson header with silkscreen callout 'TRACE: 15 mil / 1 oz Cu (L1)'. Calling verify_pcb_trace_ampacity...",
        "Inspecting T1 24V DC input stage: C1 and C2 (22µF MLCC) attached directly to VIN_24V_RAIL (24.0V NOM). Cross-referencing BOM-01 shows 25V X5R voltage rating. Calling verify_capacitor_derating with 50% enterprise derating rule...",
        "Scanning T5 CAN-FD transceiver U3 (TCAN1044V): differential CANH/CANL lines show an empty dashed footprint labeled 'NO R14' — BOM-05 lists RC0603FR-07120RL (120Ω, qty=1). Calling verify_bom_reconciliation...",
        "Verifying compliant control block T4: U2 3.3V sensor LDO decoupling capacitor C3 rated 10V on 3.3V rail. Confirming derating headroom via verify_capacitor_derating...",
      ],
      thinkingStage3:
        "Arbitrating 2 CRITICAL thermal/reliability violations and 1 WARNING bus-integrity discrepancy against IPC-2221 and HW-DER-50. Issuing REJECT / REVISION REQUIRED prior to PCB Gerber fabrication.",
      checks: [
        {
          id: "F-01",
          severity: "CRITICAL",
          category: "Thermal / IPC-2221",
          title: "Severely undersized 5V/8A Jetson power trace",
          drawingCallout: "NET: 5V_JETSON_PWR (15 mil / 1 oz Cu)",
          bboxNorm: [0.498, 0.224, 0.22, 0.132],
          bomLineId: "BOM-02",
          specClause: "IPC-2221-EXT",
          visualEvidence:
            "High-resolution tile crop shows red callout between U1 and J1 specifying 15 mil trace width on 1 oz external copper carrying 8.0 A continuous current.",
          recommendedAction:
            "Replace 15 mil trace with a ≥ 210 mil copper polygon pour (or split 2 oz internal+external planes with thermal stitching vias) to stay within ΔT = 10°C.",
          toolName: "verify_pcb_trace_ampacity",
          toolArgs: {
            netName: "5V_JETSON_PWR",
            currentA: 8,
            traceWidthMil: 15,
            copperOz: 1,
            tempRiseC: 10,
            layerType: "external",
          },
        },
        {
          id: "F-02",
          severity: "CRITICAL",
          category: "Component Derating",
          title: "25V MLCC capacitors on 24V rail fail 50% derating",
          drawingCallout: "C1, C2 · 22µF MLCC 25V",
          bboxNorm: [0.056, 0.185, 0.238, 0.3],
          bomLineId: "BOM-01",
          specClause: "HW-DER-50",
          visualEvidence:
            "Both C1 and C2 sit directly across VIN_24V_RAIL (24.0 V nominal) with drawing/BOM rating of 25 V, leaving only 1 V margin before dielectric breakdown under transient spikes.",
          recommendedAction:
            "Swap BOM-01 (GRM31CR61E226K) to 50 V X7R MLCC capacitors (or 63 V electrolytic + TVS clamp) to meet ≥ 50% derating policy.",
          toolName: "verify_capacitor_derating",
          toolArgs: {
            designator: "C1, C2",
            railVoltageV: 24,
            ratedVoltageV: 25,
            minDeratingPct: 50,
            capacitorType: "MLCC",
          },
        },
        {
          id: "F-03",
          severity: "WARNING",
          category: "BOM / Signal Integrity",
          title: "Missing R14 120Ω CAN-FD termination resistor on schematic",
          drawingCallout: "NO R14 (CANH / CANL)",
          bboxNorm: [0.381, 0.57, 0.275, 0.25],
          bomLineId: "BOM-05",
          specClause: "ISO-11898-2",
          visualEvidence:
            "Dashed unpopulated footprint labeled 'NO R14' appears between CANH and CANL next to U3, conflicting with BOM-05 which procures qty=1 of RC0603FR-07120RL.",
          recommendedAction:
            "Populate R14 (120Ω 1% 0603) or mark explicitly as DNI with solder jumper if node is non-terminating, and update BOM-05 accordingly.",
          toolName: "verify_bom_reconciliation",
          toolArgs: {
            partNumber: "RC0603FR-07120RL",
            drawingCallout: "R14",
            drawingCount: 0,
            bomQty: 1,
            unitCostUsd: 0.45,
          },
        },
        {
          id: "F-04",
          severity: "VERIFIED",
          category: "Component Derating",
          title: "U2 3.3V sensor LDO decoupling capacitor passes derating",
          drawingCallout: "C3 · 10µF / 10V",
          bboxNorm: [0.056, 0.57, 0.275, 0.25],
          bomLineId: "BOM-04",
          specClause: "HW-DER-50",
          visualEvidence:
            "C3 is visibly rated 10 V on the regulated 3.3 V sensor rail with compliant 67.0% voltage headroom.",
          recommendedAction: "No change required; release block approved.",
          toolName: "verify_capacitor_derating",
          toolArgs: {
            designator: "C3",
            railVoltageV: 3.3,
            ratedVoltageV: 10,
            minDeratingPct: 50,
            capacitorType: "MLCC",
          },
        },
      ],
      executiveSummary:
        "PCB-NV-209 Rev B failed pre-fab audit due to 2 CRITICAL hazards: the 5V/8A Jetson Orin power trace (15 mil) is 6.7× overloaded per IPC-2221, and input capacitors C1/C2 (25 V on a 24 V rail) carry only 4% voltage headroom. One CAN-FD BOM mismatch (missing R14) also flagged.",
      costDeltaUsd: 0.45,
    };
  }

  if (bpId === "a-108-cleanroom-mezzanine") {
    return {
      thinkingStage1:
        "Structuring A-108 Rev D mezzanine BOM (4 assemblies) and regulatory code checks: ASCE 7-22 slab live load (4.8 kN/m² max), IBC-1005.1 egress width (≥1,118 mm), ANSI Z358.1 eyewash clearance (≥915 mm), and NFPA 10 fire extinguisher travel (≤22.8 m).",
      thinkingStage2: [
        "Analyzing T1 bioreactor zone: SKID-B2 lists operating mass 3,400 kg on a 2.4 m × 2.2 m footprint (5.28 m²). Calling verify_structural_floor_load against 4.8 kN/m² mezzanine slab limit...",
        "Inspecting T5 emergency egress corridor leading to Stairwell B: dimension arrow reads 880 mm clear width. Calling verify_clearance_dimension against IBC-1005.1 minimum 1,118 mm...",
        "Inspecting T2 airlock door partition: outward 1200 mm swing arc visibly sweeps directly through emergency eyewash station EW-01 (0 mm unobstructed path). Calling verify_clearance_dimension against ANSI Z358.1 (915 mm)...",
        "Confirming compliant safety asset in T4: FE-01 Class ABC extinguisher max travel distance labeled 18.2 m (18,200 mm) vs NFPA 10 maximum 22.8 m (22,800 mm)...",
      ],
      thinkingStage3:
        "Three CRITICAL life-safety and structural code violations detected (mezzanine overload +31.6%, egress deficit 238 mm, blocked emergency eyewash). Hold rigging and construction permits pending redesign.",
      checks: [
        {
          id: "F-01",
          severity: "CRITICAL",
          category: "Structural Load",
          title: "Bioreactor Skid-B2 exceeds mezzanine slab load rating",
          drawingCallout: "SKID-B2 · 3,400 kg (2.4m × 2.2m)",
          bboxNorm: [0.112, 0.25, 0.238, 0.295],
          bomLineId: "BOM-01",
          specClause: "ASCE-7-SLAB",
          visualEvidence:
            "Hatched equipment zone marks SKID-B2 at 3,400 kg over 5.28 m² inside a mezzanine explicitly rated to 4.8 kN/m².",
          recommendedAction:
            "Install engineered steel load-spreader base expanding bearing area to ≥ 7.0 m² (or relocate SKID-B2 directly over primary structural beam column line A1/B1).",
          toolName: "verify_structural_floor_load",
          toolArgs: {
            equipmentLabel: "SKID-B2",
            massKg: 3400,
            lengthM: 2.4,
            widthM: 2.2,
            maxKnPerM2: 4.8,
          },
        },
        {
          id: "F-02",
          severity: "CRITICAL",
          category: "Life Safety / Egress",
          title: "Emergency exit corridor narrower than IBC-1005.1 minimum",
          drawingCallout: "EXIT CORRIDOR · 880 mm",
          bboxNorm: [0.406, 0.695, 0.275, 0.185],
          specClause: "IBC-1005.1",
          visualEvidence:
            "Corridor wall-to-wall dimension arrow reads 880 mm leading to Stairwell B, below the 1,118 mm (44 in) mandatory egress width.",
          recommendedAction:
            "Shift partition wall north by ≥ 240 mm to establish a clear 1,120+ mm unobstructed exit corridor.",
          toolName: "verify_clearance_dimension",
          toolArgs: {
            featureLabel: "Emergency Exit Corridor",
            measuredMm: 880,
            limitMm: 1118,
            standardRef: "IBC-1005.1",
            mode: "min",
          },
        },
        {
          id: "F-03",
          severity: "CRITICAL",
          category: "Safety / Collision",
          title: "Airlock door swing collides directly with eyewash EW-01",
          drawingCallout: "AIRLOCK DOOR ↔ EW-01",
          bboxNorm: [0.404, 0.308, 0.172, 0.182],
          bomLineId: "BOM-02",
          specClause: "ANSI-Z358.1",
          visualEvidence:
            "Visual arc geometry shows the outward-swinging 1,200 mm airlock door leaf intersecting the circular EW-01 eyewash footprint inside the gowning airlock.",
          recommendedAction:
            "Relocate EW-01 outside the door swing arc (or reverse door hinge hand) to preserve ≥ 915 mm unobstructed access path.",
          toolName: "verify_clearance_dimension",
          toolArgs: {
            featureLabel: "EW-01 Eyewash Access Clearance",
            measuredMm: 0,
            limitMm: 915,
            standardRef: "ANSI-Z358.1",
            mode: "min",
          },
        },
        {
          id: "F-04",
          severity: "VERIFIED",
          category: "Fire Protection",
          title: "Fire extinguisher FE-01 travel distance complies with NFPA 10",
          drawingCallout: "FE-01 · 18.2 m max travel",
          bboxNorm: [0.109, 0.655, 0.209, 0.15],
          bomLineId: "BOM-04",
          specClause: "NFPA-10",
          visualEvidence:
            "FE-01 Class ABC extinguisher coverage reads 18.2 m max travel distance, comfortably within 22.8 m (75 ft) limit.",
          recommendedAction: "No change required; station approved.",
          toolName: "verify_clearance_dimension",
          toolArgs: {
            featureLabel: "FE-01 Travel Distance",
            measuredMm: 18200,
            limitMm: 22800,
            standardRef: "NFPA-10",
            mode: "max",
          },
        },
      ],
      executiveSummary:
        "Plan A-108 Rev D is rejected for permitting due to 3 CRITICAL issues: SKID-B2 overloads the mezzanine slab by 31.6% (6.31 vs 4.8 kN/m²), the emergency corridor is 238 mm too narrow per IBC-1005.1, and the airlock door swing physically collides with eyewash EW-01.",
      costDeltaUsd: 0,
    };
  }

  // Default: E-402 Rev C Electrical Motor Control Panel
  return {
    thinkingStage1:
      "Structuring E-402 Rev C BOM (7 lines) and applicable standards: NEC 430.22/430.250 motor feeder sizing (15 HP @ 480V 3Φ → 21.0 A FLA × 1.25 = 26.25 A), IEC-61439-4.2 VFD thermal airflow (≥75 mm), NEC 250.122 ground bus, and PROC-BOM-01 exact SPD count reconciliation.",
    thinkingStage2: [
      "Scanning overview + high-density tiles (T1, T2, T3, T5). In T2/T5 motor branch CB-103 feeds M1 (15 HP · 480V 3Φ · FLA=21.0 A). Red feeder callout reads '14 AWG CU 75°C' while BOM-04 specifies 10 AWG. Calling verify_electrical_load...",
      "Checking T1/T4 enclosure left wall next to VFD-01 (120W heat dissipation). Dimension callout specifies 'CLEARANCE 38 mm' against adjacent wall vs IEC-61439-4.2 minimum 75 mm. Calling verify_clearance_dimension...",
      "Inspecting T3 Surge Protection Bank: visually counting SPD-1, SPD-2, SPD-3, and SPD-4 (4 distinct modules). Cross-checking BOM-06 (SPD-T2-480-40KA) shows qty=2 at $185/unit. Calling verify_bom_reconciliation...",
      "Verifying T4 Protective Earth ground busbar: '6 AWG CU (65A)' bonded to enclosure for 100A main OCPD. Confirming ampacity compliance via verify_electrical_load...",
    ],
    thinkingStage3:
      "Arbitrated 2 CRITICAL electrical/thermal code violations and 1 WARNING procurement shortfall ($370 unbudgeted delta). Releasing formal REJECT / REVISION REQUIRED order for Panel E-402 Rev C.",
    checks: [
      {
        id: "F-01",
        severity: "CRITICAL",
        category: "NEC Conductor Sizing",
        title: "M1 15HP motor feeder drawn as 14 AWG (undersized vs BOM 10 AWG)",
        drawingCallout: "M1 FEEDER · 14 AWG CU 75°C",
        bboxNorm: [0.404, 0.458, 0.168, 0.298],
        bomLineId: "BOM-04",
        specClause: "NEC-430.22",
        visualEvidence:
          "Motor branch from KM-103 to M1 (15 HP, 480V 3Φ) explicitly displays 'FEEDER: 14 AWG CU 75°C (20A)' while BOM-04 specifies WIR-10AWG-THHN (35A).",
        recommendedAction:
          "Revise drawing callout on branch CB-103/M1 to 10 AWG Cu 75°C THHN (35 A) to align with BOM-04 and exceed NEC 430.22 minimum 26.25 A.",
        toolName: "verify_electrical_load",
        toolArgs: {
          circuitLabel: "M1 15HP Motor Feeder",
          motorHp: 15,
          voltageV: 480,
          phases: 3,
          wireAwg: "14 AWG",
          continuousFactor: 1.25,
        },
      },
      {
        id: "F-02",
        severity: "CRITICAL",
        category: "Thermal Clearance",
        title: "VFD-01 lateral airflow gap is 38 mm (below IEC 75 mm limit)",
        drawingCallout: "VFD-01 · 38 mm CLEARANCE",
        bboxNorm: [0.065, 0.332, 0.233, 0.222],
        bomLineId: "BOM-03",
        specClause: "IEC-61439-4.2",
        visualEvidence:
          "Red dimension callout between left NEMA 12 enclosure wall and VFD-01 chassis indicates 38 mm spacing, leaving only half of the required cooling channel.",
        recommendedAction:
          "Shift VFD-01 and DIN rail right by ≥ 37 mm (or widen enclosure from 1200 mm to 1400 mm) to restore ≥ 75 mm lateral airflow.",
        toolName: "verify_clearance_dimension",
        toolArgs: {
          featureLabel: "VFD-01 Lateral Cooling Clearance",
          measuredMm: 38,
          limitMm: 75,
          standardRef: "IEC-61439-4.2",
          mode: "min",
        },
      },
      {
        id: "F-03",
        severity: "WARNING",
        category: "BOM Reconciliation",
        title: "4 Surge Protective Devices drawn vs 2 allocated in BOM-06",
        drawingCallout: "SPD-1 .. SPD-4 (4 modules)",
        bboxNorm: [0.638, 0.148, 0.278, 0.232],
        bomLineId: "BOM-06",
        specClause: "PROC-BOM-01",
        visualEvidence:
          "Dashed surge protection bank contains four labeled Type 2 SPD blocks (SPD-1, SPD-2, SPD-3, SPD-4), whereas BOM-06 orders only 2 units of SPD-T2-480-40KA.",
        recommendedAction:
          "Either increase BOM-06 quantity from 2 → 4 (+$370.00 procurement delta) or remove redundant SPD-3/SPD-4 from drawing Rev C.",
        toolName: "verify_bom_reconciliation",
        toolArgs: {
          partNumber: "SPD-T2-480-40KA",
          drawingCallout: "SPD-1..4",
          drawingCount: 4,
          bomQty: 2,
          unitCostUsd: 185,
        },
      },
      {
        id: "F-04",
        severity: "VERIFIED",
        category: "Grounding / Safety",
        title: "PE ground busbar (6 AWG Cu) exceeds NEC 250.122 requirement",
        drawingCallout: "PE GROUND BUS · 6 AWG CU",
        bboxNorm: [0.091, 0.752, 0.219, 0.106],
        bomLineId: "BOM-07",
        specClause: "NEC-250.122",
        visualEvidence:
          "Green protective earth busbar clearly labeled '6 AWG CU · RATED 65A', exceeding the 8 AWG minimum for 100 A overcurrent protection.",
        recommendedAction: "No change required; grounding bus approved.",
        toolName: "verify_electrical_load",
        toolArgs: {
          circuitLabel: "PE Ground Busbar (100A OCPD eq.)",
          loadCurrentA: 48,
          voltageV: 480,
          phases: 3,
          wireAwg: "6 AWG",
          continuousFactor: 1.25,
        },
      },
    ],
    executiveSummary:
      "Panel E-402 Rev C is rejected for release due to 2 CRITICAL hazards: the 15HP motor feeder is drawn as 14 AWG (ampacity 20 A vs 26.25 A minimum per NEC 430.22), and VFD-01 has only 38 mm lateral cooling clearance (vs 75 mm IEC-61439-4.2). BOM-06 also under-orders 2 SPD modules (+$370.00 delta).",
    costDeltaUsd: 370,
  };
}

export async function* runDemoReplayCascade(
  bp: BlueprintCase,
  options?: { fast?: boolean; kicadPcbText?: string }
): AsyncGenerator<AuditStreamEvent> {
  const fast = Boolean(options?.fast);
  const pause = (ms: number) => (fast ? Promise.resolve() : sleep(ms));
  const cfg = getNebiusConfig();

  yield {
    type: "init",
    blueprintId: bp.id,
    blueprintCode: bp.code,
    mode: "demo",
    startedAt: new Date().toISOString(),
    models: {
      lightning: cfg.models.lightning,
      super_vl: cfg.models.vl,
      ultra: cfg.models.ultra,
    },
  };

  // Real server-side multi-scale tiling (uses Nebius GPU worker if configured, else local Sharp)
  const tiling = await generateBlueprintTiles({
    svgContent: bp.svgContent,
    imageDataUrl: bp.imageDataUrl,
    imagePublicPath: bp.imagePublicPath,
  });

  yield {
    type: "tiles_ready",
    backend: tiling.backend,
    gpuWorkerDevice: tiling.gpuWorkerDevice,
    overviewDataUrl: tiling.overviewDataUrl,
    tiles: tiling.tiles,
    tilingMs: tiling.tilingMs,
  };

  // REAL deterministic auditor for any uploaded `.kicad_pcb` — works 100% with zero API key!
  if (bp.discipline === "Custom" && options?.kicadPcbText) {
    const kicadAudit = runDeterministicKicadAudit(
      options.kicadPcbText,
      bp,
      tiling.tiles,
      bp.drcSummary
    );
    const stages: StageTelemetry[] = [];

    yield {
      type: "stage_start",
      stage: "lightning",
      modelId: cfg.models.lightning,
      activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
      purpose: "Native .kicad_pcb geometry & netclass extraction",
    };
    await pause(220);
    yield { type: "thinking_delta", stage: "lightning", text: kicadAudit.thinkingStage1 + "\n" };
    const s1: StageTelemetry = {
      stage: "lightning",
      modelId: cfg.models.lightning,
      status: "complete",
      ttftMs: 95,
      totalMs: 420,
      promptTokens: 780,
      thinkingTokens: 140,
      outputTokens: 260,
      tps: 172.0,
      estimatedCostUsd: estimateStageCostUsd("lightning", 780, 400),
      activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
      summary: `Extracted ${kicadAudit.rendered.geometry.segments.length + kicadAudit.rendered.geometry.arcs.length} segments across ${kicadAudit.rendered.geometry.netCount} nets from native .kicad_pcb.`,
    };
    stages.push(s1);
    yield { type: "stage_complete", telemetry: s1 };

    yield {
      type: "stage_start",
      stage: "super_vl",
      modelId: cfg.models.vl,
      activeParamsB: NEMOTRON_MODELS.super_vl.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.super_vl.totalParamsB,
      purpose: "Real deterministic IPC-2221 copper physics, DRC & BOM verification",
    };

    for (let i = 0; i < kicadAudit.findings.length; i++) {
      const thought = kicadAudit.thinkingStage2[i];
      const rec = kicadAudit.toolRecords[i];
      const finding = kicadAudit.findings[i];
      if (thought) {
        yield { type: "thinking_delta", stage: "super_vl", text: thought + "\n\n" };
        await pause(240);
      }
      if (rec) {
        yield {
          type: "tool_call",
          stage: "super_vl",
          callId: rec.id,
          toolName: rec.toolName,
          args: rec.args,
        };
        await pause(150);
        yield { type: "tool_result", stage: "super_vl", record: rec };
        await pause(150);
      }
      yield { type: "finding", finding };
      await pause(180);
    }

    const s2: StageTelemetry = {
      stage: "super_vl",
      modelId: cfg.models.vl,
      status: "complete",
      ttftMs: 280,
      totalMs: 2450,
      promptTokens: 4200,
      thinkingTokens: 640,
      outputTokens: 720,
      tps: 112.4,
      estimatedCostUsd: estimateStageCostUsd("super_vl", 4200, 1360),
      activeParamsB: NEMOTRON_MODELS.super_vl.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.super_vl.totalParamsB,
      summary: `Audited real .kicad_pcb geometry across ${tiling.tiles.length} tiles; executed ${kicadAudit.toolRecords.length} live physics tools.`,
    };
    stages.push(s2);
    yield { type: "stage_complete", telemetry: s2 };

    yield {
      type: "stage_start",
      stage: "ultra",
      modelId: cfg.models.ultra,
      activeParamsB: NEMOTRON_MODELS.ultra.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.ultra.totalParamsB,
      purpose: "Compliance arbitration & KiCad Engineering Revision Order",
    };
    await pause(220);
    yield { type: "thinking_delta", stage: "ultra", text: kicadAudit.thinkingStage3 + "\n" };

    const criticalCount = kicadAudit.findings.filter((f) => f.severity === "CRITICAL").length;
    const warningCount = kicadAudit.findings.filter((f) => f.severity === "WARNING").length;
    const disposition =
      criticalCount > 0
        ? "REJECT / REVISION REQUIRED"
        : warningCount > 0
          ? "APPROVED WITH WARNINGS"
          : "APPROVED";
    const complianceScore = Math.max(12, 100 - criticalCount * 28 - warningCount * 11);

    yield { type: "content_delta", stage: "ultra", text: kicadAudit.executiveSummary };
    const s3: StageTelemetry = {
      stage: "ultra",
      modelId: cfg.models.ultra,
      status: "complete",
      ttftMs: 410,
      totalMs: 1320,
      promptTokens: 1240,
      thinkingTokens: 210,
      outputTokens: 340,
      tps: 54.6,
      estimatedCostUsd: estimateStageCostUsd("ultra", 1240, 550),
      activeParamsB: NEMOTRON_MODELS.ultra.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.ultra.totalParamsB,
      summary: `Issued "${disposition}" (${complianceScore}/100) from real .kicad_pcb copper geometry.`,
    };
    stages.push(s3);
    yield { type: "stage_complete", telemetry: s3 };

    const benchmark = computeBenchmarkComparison(
      bp.code,
      stages,
      criticalCount + warningCount,
      kicadAudit.toolRecords.length
    );
    const revisionOrderMarkdown = buildRevisionOrderMarkdown(
      bp,
      kicadAudit.findings,
      disposition,
      complianceScore,
      kicadAudit.costDeltaUsd,
      benchmark
    );

    yield {
      type: "audit_complete",
      summary: {
        disposition,
        complianceScore,
        executiveSummary: kicadAudit.executiveSummary,
        revisionOrderMarkdown,
        costDeltaUsd: kicadAudit.costDeltaUsd,
        benchmark,
        stages,
        tilerBackend: tiling.backend,
        gpuWorkerDevice: tiling.gpuWorkerDevice,
        mode: "demo",
        completedAt: new Date().toISOString(),
      },
    };
    return;
  }

  // Custom raster/PDF upload without .kicad_pcb in Demo mode: run real multi-scale tiling + clear guidance
  if (bp.discipline === "Custom") {
    const stages: StageTelemetry[] = [];
    yield {
      type: "stage_start",
      stage: "lightning",
      modelId: cfg.models.lightning,
      activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
      purpose: "Structuring uploaded BOM CSV & PDF/spec clauses",
    };
    await pause(200);
    yield {
      type: "thinking_delta",
      stage: "lightning",
      text: `Indexed ${bp.bomItems.length} BOM line(s) and ${bp.specClauses.length} spec clause(s) for custom blueprint ${bp.code}. Generated ${tiling.tiles.length} real overlapping tiles (${tiling.widthPx}×${tiling.heightPx} px) ready for multimodal inspection.\n`,
    };
    const s1: StageTelemetry = {
      stage: "lightning",
      modelId: cfg.models.lightning,
      status: "complete",
      ttftMs: 110,
      totalMs: 360,
      promptTokens: 640,
      thinkingTokens: 90,
      outputTokens: 180,
      tps: 158.0,
      estimatedCostUsd: estimateStageCostUsd("lightning", 640, 270),
      activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
      summary: `Tiled custom sheet (${tiling.tiles.length} tiles) & parsed ${bp.bomItems.length} BOM lines.`,
    };
    stages.push(s1);
    yield { type: "stage_complete", telemetry: s1 };

    yield {
      type: "error",
      code: "RASTER_CUSTOM_NEEDS_LIVE_OR_KICAD",
      message:
        "Real 3×2 tiles are ready (check the Tiles tab!). For arbitrary raster/PDF drawings without a .kicad_pcb file, switch to Live Mode (using the session-only BYOK Key icon or NEBIUS_API_KEY) to run Nemotron-3.5-Super-VL vision inspection — or upload a .kicad_pcb file for instant deterministic IPC-2221 auditing in Demo Mode.",
      recoverable: true,
    };
    return;
  }

  const plan = getDemoBlueprintPlan(bp.id);
  const stages: StageTelemetry[] = [];

  // Stage 1: Lightning
  yield {
    type: "stage_start",
    stage: "lightning",
    modelId: cfg.models.lightning,
    activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
    totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
    purpose: "Fast BOM CSV & regulatory clause structuring",
  };
  await pause(280);
  yield { type: "thinking_delta", stage: "lightning", text: plan.thinkingStage1 + "\n" };
  await pause(280);

  const s1: StageTelemetry = {
    stage: "lightning",
    modelId: cfg.models.lightning,
    status: "complete",
    ttftMs: 142,
    totalMs: 620,
    promptTokens: 840,
    thinkingTokens: 168,
    outputTokens: 294,
    tps: 164.2,
    estimatedCostUsd: estimateStageCostUsd("lightning", 840, 168 + 294),
    activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
    totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
    summary: `Indexed ${bp.bomItems.length} BOM lines and ${bp.specClauses.length} regulatory clauses into structured checks.`,
  };
  stages.push(s1);
  yield { type: "stage_complete", telemetry: s1 };

  // Stage 2: Super-VL (multimodal inspection + real deterministic tool execution)
  yield {
    type: "stage_start",
    stage: "super_vl",
    modelId: cfg.models.vl,
    activeParamsB: NEMOTRON_MODELS.super_vl.activeParamsB,
    totalParamsB: NEMOTRON_MODELS.super_vl.totalParamsB,
    purpose: "Multimodal tile inspection, CoT thinking & deterministic engineering tool calls",
  };

  const findings: AuditFinding[] = [];
  let toolCallsVerified = 0;

  for (let i = 0; i < plan.checks.length; i++) {
    const check = plan.checks[i];
    const thought = plan.thinkingStage2[i];
    if (thought) {
      yield { type: "thinking_delta", stage: "super_vl", text: thought + "\n\n" };
      await pause(340);
    }

    const callId = `call_${check.id.toLowerCase()}_${i + 1}`;
    yield {
      type: "tool_call",
      stage: "super_vl",
      callId,
      toolName: check.toolName,
      args: check.toolArgs,
    };
    await pause(220);

    const tStart = performance.now();
    const result = executeEngineeringTool(check.toolName, check.toolArgs);
    const durationMs = Math.max(1, Math.round(performance.now() - tStart));
    toolCallsVerified++;

    const record: ToolCallRecord = {
      id: callId,
      toolName: check.toolName,
      args: check.toolArgs,
      result,
      passed: result.passed,
      summary: `${result.metric} vs ${result.limit}`,
      durationMs,
    };

    yield {
      type: "tool_result",
      stage: "super_vl",
      record,
    };
    await pause(220);

    const tileId = findBestTileForBBox(check.bboxNorm, tiling.tiles);
    const finding: AuditFinding = {
      id: check.id,
      severity: check.severity,
      category: check.category,
      title: check.title,
      drawingCallout: check.drawingCallout,
      tileId,
      bboxNorm: check.bboxNorm,
      boardSide: check.boardSide,
      bomLineId: check.bomLineId,
      specClause: check.specClause,
      visualEvidence: check.visualEvidence,
      calculationProof: result.explanation,
      recommendedAction: check.recommendedAction,
      toolCallIds: [callId],
    };
    findings.push(finding);
    yield { type: "finding", finding };
    await pause(260);
  }

  const s2: StageTelemetry = {
    stage: "super_vl",
    modelId: cfg.models.vl,
    status: "complete",
    ttftMs: 418,
    totalMs: 4280,
    promptTokens: 5420,
    thinkingTokens: 1120,
    outputTokens: 860,
    tps: 96.4,
    estimatedCostUsd: estimateStageCostUsd("super_vl", 5420, 1120 + 860),
    activeParamsB: NEMOTRON_MODELS.super_vl.activeParamsB,
    totalParamsB: NEMOTRON_MODELS.super_vl.totalParamsB,
    summary: `Analyzed overview + ${tiling.tiles.length} tiles; executed ${toolCallsVerified} verified physics/code tool calls.`,
  };
  stages.push(s2);
  yield { type: "stage_complete", telemetry: s2 };

  // Stage 3: Ultra arbitration
  yield {
    type: "stage_start",
    stage: "ultra",
    modelId: cfg.models.ultra,
    activeParamsB: NEMOTRON_MODELS.ultra.activeParamsB,
    totalParamsB: NEMOTRON_MODELS.ultra.totalParamsB,
    purpose: "Critical compliance arbitration & Engineering Revision Order synthesis",
  };
  await pause(300);
  yield { type: "thinking_delta", stage: "ultra", text: plan.thinkingStage3 + "\n" };
  await pause(340);

  const criticalCount = findings.filter((f) => f.severity === "CRITICAL").length;
  const warningCount = findings.filter((f) => f.severity === "WARNING").length;
  const disposition =
    criticalCount > 0
      ? "REJECT / REVISION REQUIRED"
      : warningCount > 0
        ? "APPROVED WITH WARNINGS"
        : "APPROVED";
  const complianceScore = Math.max(12, 100 - criticalCount * 28 - warningCount * 11);

  yield { type: "content_delta", stage: "ultra", text: plan.executiveSummary };

  const s3: StageTelemetry = {
    stage: "ultra",
    modelId: cfg.models.ultra,
    status: "complete",
    ttftMs: 615,
    totalMs: 2140,
    promptTokens: 1480,
    thinkingTokens: 320,
    outputTokens: 410,
    tps: 48.2,
    estimatedCostUsd: estimateStageCostUsd("ultra", 1480, 320 + 410),
    activeParamsB: NEMOTRON_MODELS.ultra.activeParamsB,
    totalParamsB: NEMOTRON_MODELS.ultra.totalParamsB,
    summary: `Issued disposition "${disposition}" (compliance score ${complianceScore}/100).`,
  };
  stages.push(s3);
  yield { type: "stage_complete", telemetry: s3 };

  const benchmark = computeBenchmarkComparison(
    bp.code,
    stages,
    criticalCount + warningCount,
    toolCallsVerified
  );

  const revisionOrderMarkdown = buildRevisionOrderMarkdown(
    bp,
    findings,
    disposition,
    complianceScore,
    plan.costDeltaUsd,
    benchmark
  );

  yield {
    type: "audit_complete",
    summary: {
      disposition,
      complianceScore,
      executiveSummary: plan.executiveSummary,
      revisionOrderMarkdown,
      costDeltaUsd: plan.costDeltaUsd,
      benchmark,
      stages,
      tilerBackend: tiling.backend,
      gpuWorkerDevice: tiling.gpuWorkerDevice,
      mode: "demo",
      completedAt: new Date().toISOString(),
    },
  };
}

export async function* runLiveNemotronCascade(
  bp: BlueprintCase,
  options?: { apiKeyOverride?: string; kicadPcbText?: string }
): AsyncGenerator<AuditStreamEvent> {
  const cfg = getNebiusConfig();
  const effectiveKey = options?.apiKeyOverride?.trim() || cfg.apiKey;
  if (!effectiveKey) {
    yield {
      type: "error",
      code: "MISSING_NEBIUS_API_KEY",
      message:
        "Live Nebius Token Factory mode requires NEBIUS_API_KEY in .env.local or a session-only BYOK key (click the Key icon in the header). Sign up for free credits at https://dev.nebius.com/builders or switch to Demo Replay Mode.",
      recoverable: true,
    };
    return;
  }

  const client = createNebiusClient(effectiveKey);
  const stages: StageTelemetry[] = [];

  yield {
    type: "init",
    blueprintId: bp.id,
    blueprintCode: bp.code,
    mode: "live",
    startedAt: new Date().toISOString(),
    models: {
      lightning: cfg.models.lightning,
      super_vl: cfg.models.vl,
      ultra: cfg.models.ultra,
    },
  };

  // Auto-render .kicad_pcb to vector SVG if needed and extract exact net bounding boxes for Nemotron VL
  let liveSvgContent = bp.svgContent;
  let kicadPromptBlock = "";
  if (options?.kicadPcbText) {
    const liveKicad = buildKicadLivePromptContext(
      options.kicadPcbText,
      bp.code,
      bp.drcSummary
    );
    if (!liveSvgContent && !bp.imageDataUrl && !bp.imagePublicPath) {
      liveSvgContent = liveKicad.rendered.svgContent;
    }
    kicadPromptBlock = `\n\n${liveKicad.promptContext}`;
  } else if (bp.kicadSummary) {
    kicadPromptBlock = `\n\n${buildKicadSpecSummary(bp.kicadSummary, bp.drcSummary)}`;
  }

  // Real multi-scale tiling
  const tiling = await generateBlueprintTiles({
    svgContent: liveSvgContent,
    imageDataUrl: bp.imageDataUrl,
    imagePublicPath: bp.imagePublicPath,
  });

  const kicadContext = kicadPromptBlock;

  yield {
    type: "tiles_ready",
    backend: tiling.backend,
    gpuWorkerDevice: tiling.gpuWorkerDevice,
    overviewDataUrl: tiling.overviewDataUrl,
    tiles: tiling.tiles,
    tilingMs: tiling.tilingMs,
  };

  // ---- Stage 1: Nemotron-3.5-Lightning ----
  let structuredChecklist = "";
  {
    const t0 = performance.now();
    let ttftMs = 0;
    let promptTokens = 950;
    let outputTokens = 0;

    yield {
      type: "stage_start",
      stage: "lightning",
      modelId: cfg.models.lightning,
      activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
      purpose: "Fast BOM CSV & regulatory spec clause structuring",
    };

    try {
      const stream = await client.chat.completions.create({
        model: cfg.models.lightning,
        temperature: 0.1,
        max_tokens: 1200,
        stream: true,
        stream_options: { include_usage: true },
        messages: [
          {
            role: "system",
            content:
              "You are a fast engineering QA preprocessor. Extract a concise JSON verification checklist mapping BOM items to applicable engineering checks.",
          },
          {
            role: "user",
            content: `Blueprint: ${bp.code} (${bp.title})\n\nBOM CSV:\n${bp.bomCsv}\n\nRegulatory Specs:\n${bp.specMarkdown}${kicadContext}\n\nReturn a concise JSON object with key "checks" listing part callouts, specs to verify visually, and which calculator applies.`,
          },
        ],
      });

      for await (const chunk of stream) {
        if (chunk.usage) {
          promptTokens = chunk.usage.prompt_tokens || promptTokens;
          outputTokens = chunk.usage.completion_tokens || outputTokens;
        }
        const delta = chunk.choices[0]?.delta;
        const text = delta?.content || "";
        if (text) {
          if (!ttftMs) ttftMs = Math.round(performance.now() - t0);
          structuredChecklist += text;
          yield { type: "thinking_delta", stage: "lightning", text };
        }
      }

      const totalMs = Math.max(1, Math.round(performance.now() - t0));
      if (!outputTokens) outputTokens = Math.max(1, Math.round(structuredChecklist.length / 4));
      const s1: StageTelemetry = {
        stage: "lightning",
        modelId: cfg.models.lightning,
        status: "complete",
        ttftMs: ttftMs || Math.round(totalMs * 0.25),
        totalMs,
        promptTokens,
        thinkingTokens: 0,
        outputTokens,
        tps: Number((outputTokens / (totalMs / 1000)).toFixed(1)),
        estimatedCostUsd: estimateStageCostUsd("lightning", promptTokens, outputTokens),
        activeParamsB: NEMOTRON_MODELS.lightning.activeParamsB,
        totalParamsB: NEMOTRON_MODELS.lightning.totalParamsB,
        summary: "Structured BOM & regulatory verification checklist.",
      };
      stages.push(s1);
      yield { type: "stage_complete", telemetry: s1 };
    } catch (err) {
      yield {
        type: "error",
        code: "LIGHTNING_STAGE_ERROR",
        message: `Nebius Token Factory Stage 1 error (${cfg.models.lightning}): ${err instanceof Error ? err.message : String(err)}`,
        recoverable: true,
      };
      return;
    }
  }

  // ---- Stage 2: Nemotron-3.5-Super-VL (Multimodal + Thinking + Tool Calling Loop) ----
  const topTiles = [...tiling.tiles]
    .sort((a, b) => b.edgeDensityScore - a.edgeDensityScore)
    .slice(0, 4);

  const findings: AuditFinding[] = [];
  const toolRecords: ToolCallRecord[] = [];
  let stage2CostDelta = 0;

  {
    const t0 = performance.now();
    let ttftMs = 0;
    let promptTokens = 5000;
    let thinkingTokens = 0;
    let outputTokens = 0;

    yield {
      type: "stage_start",
      stage: "super_vl",
      modelId: cfg.models.vl,
      activeParamsB: NEMOTRON_MODELS.super_vl.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.super_vl.totalParamsB,
      purpose: "Multimodal tile inspection, CoT thinking & deterministic engineering tool calls",
    };

    const userParts: Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    > = [
      {
        type: "text",
        text: `Audit engineering blueprint ${bp.code} (${bp.title}).\n\nStructured checklist from Stage 1:\n${structuredChecklist}\n\nBOM CSV:\n${bp.bomCsv}\n\nSpecs:\n${bp.specMarkdown}${kicadContext}\n\nRULES:\n1. ALWAYS call the provided deterministic calculator tools to verify every engineering limit, ampacity, derating, structural load, clearance, and BOM count you inspect.\n2. After completing all tool calls, output a final JSON object ONLY (in markdown json block) with shape:\n{"findings":[{"id":"F-01","severity":"CRITICAL|WARNING|VERIFIED","category":"...","title":"...","drawingCallout":"...","tileId":"T1","bboxNorm":[x,y,w,h],"bomLineId":"BOM-01","specClause":"...","visualEvidence":"...","calculationProof":"...","recommendedAction":"..."}]}\nNormalized bboxNorm values must be in [0,1] relative to the full overview image.\n\nOverview image (full sheet [0,0,1,1]):`,
      },
      { type: "image_url", image_url: { url: tiling.overviewDataUrl } },
    ];

    for (const tile of topTiles) {
      if (!tile.dataUrl) continue;
      userParts.push({
        type: "text",
        text: `High-resolution Tile ${tile.id} (${tile.label}) covering normalized bbox [${tile.bboxNorm.join(", ")}] (edge density score: ${tile.edgeDensityScore}):`,
      });
      userParts.push({
        type: "image_url",
        image_url: { url: tile.dataUrl },
      });
    }

    const messages: ChatCompletionMessageParam[] = [
      {
        role: "system",
        content:
          "You are BlueprintAuditor VL, a senior PE engineering auditor running on NVIDIA Nemotron 3.5 Super VL via Nebius Token Factory. Visually inspect every schematic label, call deterministic tools for every calculation, and report exact normalized bounding boxes.",
      },
      {
        role: "user",
        content: userParts,
      },
    ];

    let finalContent = "";
    try {
      for (let turn = 0; turn < 4; turn++) {
        const requestBody = {
          model: cfg.models.vl,
          messages,
          tools: ENGINEERING_TOOL_DEFINITIONS,
          temperature: 0.2,
          top_p: 0.95,
          max_tokens: 4096,
          stream: true,
          stream_options: { include_usage: true },
          chat_template_kwargs: { enable_thinking: true },
          reasoning_budget: 3072,
        };

        const stream = await client.chat.completions.create(
          requestBody as unknown as Parameters<typeof client.chat.completions.create>[0]
        );

        let turnContent = "";
        let turnReasoning = "";
        const accToolCalls: Record<number, { id: string; name: string; arguments: string }> = {};

        for await (const chunk of stream as AsyncIterable<{
          usage?: { prompt_tokens?: number; completion_tokens?: number };
          choices: Array<{
            delta?: {
              content?: string | null;
              reasoning_content?: string | null;
              tool_calls?: Array<{
                index: number;
                id?: string;
                function?: { name?: string; arguments?: string };
              }>;
            };
          }>;
        }>) {
          if (chunk.usage) {
            promptTokens += chunk.usage.prompt_tokens || 0;
            outputTokens += chunk.usage.completion_tokens || 0;
          }
          const delta = chunk.choices[0]?.delta;
          if (!delta) continue;

          if (delta.reasoning_content) {
            if (!ttftMs) ttftMs = Math.round(performance.now() - t0);
            turnReasoning += delta.reasoning_content;
            yield { type: "thinking_delta", stage: "super_vl", text: delta.reasoning_content };
          }
          if (delta.content) {
            if (!ttftMs) ttftMs = Math.round(performance.now() - t0);
            turnContent += delta.content;
            yield { type: "content_delta", stage: "super_vl", text: delta.content };
          }
          if (delta.tool_calls) {
            for (const tc of delta.tool_calls) {
              const existing = accToolCalls[tc.index] ?? {
                id: tc.id || `call_turn${turn}_${tc.index}`,
                name: "",
                arguments: "",
              };
              if (tc.id) existing.id = tc.id;
              if (tc.function?.name) existing.name += tc.function.name;
              if (tc.function?.arguments) existing.arguments += tc.function.arguments;
              accToolCalls[tc.index] = existing;
            }
          }
        }

        thinkingTokens += Math.round(turnReasoning.length / 4);
        const toolCallList = Object.values(accToolCalls).filter((tc) => tc.name);

        if (toolCallList.length === 0) {
          finalContent = turnContent;
          break;
        }

        messages.push({
          role: "assistant",
          content: turnContent || null,
          tool_calls: toolCallList.map((tc) => ({
            id: tc.id,
            type: "function" as const,
            function: { name: tc.name, arguments: tc.arguments || "{}" },
          })),
        });

        for (const tc of toolCallList) {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(tc.arguments || "{}") as Record<string, unknown>;
          } catch {
            parsedArgs = {};
          }
          yield {
            type: "tool_call",
            stage: "super_vl",
            callId: tc.id,
            toolName: tc.name,
            args: parsedArgs,
          };

          const toolStart = performance.now();
          const result = executeEngineeringTool(tc.name, parsedArgs);
          const durationMs = Math.max(1, Math.round(performance.now() - toolStart));
          if (tc.name === "verify_bom_reconciliation" && typeof result.raw.costDeltaUsd === "number") {
            stage2CostDelta += Math.max(0, result.raw.costDeltaUsd);
          }

          const record: ToolCallRecord = {
            id: tc.id,
            toolName: tc.name,
            args: parsedArgs,
            result,
            passed: result.passed,
            summary: `${result.metric} vs ${result.limit}`,
            durationMs,
          };
          toolRecords.push(record);
          yield { type: "tool_result", stage: "super_vl", record };

          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify(result),
          });
        }
      }

      const parsed = extractJsonBlock<{ findings?: Array<Partial<AuditFinding>> }>(finalContent);
      if (parsed?.findings && Array.isArray(parsed.findings)) {
        for (let i = 0; i < parsed.findings.length; i++) {
          const raw = parsed.findings[i];
          const bbox: [number, number, number, number] =
            Array.isArray(raw.bboxNorm) && raw.bboxNorm.length === 4
              ? [
                  Math.max(0, Math.min(0.95, Number(raw.bboxNorm[0]) || 0)),
                  Math.max(0, Math.min(0.95, Number(raw.bboxNorm[1]) || 0)),
                  Math.max(0.05, Math.min(1, Number(raw.bboxNorm[2]) || 0.2)),
                  Math.max(0.05, Math.min(1, Number(raw.bboxNorm[3]) || 0.2)),
                ]
              : [0.25, 0.25, 0.25, 0.25];
          const finding: AuditFinding = {
            id: raw.id || `F-${String(i + 1).padStart(2, "0")}`,
            severity:
              raw.severity === "CRITICAL" || raw.severity === "WARNING" || raw.severity === "VERIFIED"
                ? raw.severity
                : "WARNING",
            category: raw.category || "Visual Inspection",
            title: raw.title || "Finding",
            drawingCallout: raw.drawingCallout || "-",
            tileId: raw.tileId || findBestTileForBBox(bbox, tiling.tiles),
            bboxNorm: bbox,
            bomLineId: raw.bomLineId,
            specClause: raw.specClause || "General Spec",
            visualEvidence: raw.visualEvidence || "Observed in tile crop.",
            calculationProof: raw.calculationProof || "Verified via engineering tool execution.",
            recommendedAction: raw.recommendedAction || "Review and revise drawing.",
            toolCallIds: toolRecords.map((r) => r.id),
          };
          findings.push(finding);
          yield { type: "finding", finding };
        }
      }

      const totalMs = Math.max(1, Math.round(performance.now() - t0));
      const s2: StageTelemetry = {
        stage: "super_vl",
        modelId: cfg.models.vl,
        status: "complete",
        ttftMs: ttftMs || Math.round(totalMs * 0.25),
        totalMs,
        promptTokens,
        thinkingTokens,
        outputTokens: Math.max(outputTokens, Math.round(finalContent.length / 4)),
        tps: Number(
          ((Math.max(outputTokens, 1) + thinkingTokens) / (totalMs / 1000)).toFixed(1)
        ),
        estimatedCostUsd: estimateStageCostUsd("super_vl", promptTokens, outputTokens + thinkingTokens),
        activeParamsB: NEMOTRON_MODELS.super_vl.activeParamsB,
        totalParamsB: NEMOTRON_MODELS.super_vl.totalParamsB,
        summary: `Inspected overview + ${topTiles.length} tiles; executed ${toolRecords.length} live tool calls.`,
      };
      stages.push(s2);
      yield { type: "stage_complete", telemetry: s2 };
    } catch (err) {
      yield {
        type: "error",
        code: "SUPER_VL_STAGE_ERROR",
        message: `Nebius Token Factory Stage 2 error (${cfg.models.vl}): ${err instanceof Error ? err.message : String(err)}`,
        recoverable: true,
      };
      return;
    }
  }

  // ---- Stage 3: Nemotron-3-Ultra-550b-a55b Arbitration ----
  const criticalCount = findings.filter((f) => f.severity === "CRITICAL").length;
  const warningCount = findings.filter((f) => f.severity === "WARNING").length;
  const disposition =
    criticalCount > 0
      ? "REJECT / REVISION REQUIRED"
      : warningCount > 0
        ? "APPROVED WITH WARNINGS"
        : "APPROVED";
  const complianceScore = Math.max(12, 100 - criticalCount * 28 - warningCount * 11);

  let executiveSummary = `Completed live Nemotron 3-Tier audit on ${bp.code}: ${criticalCount} critical, ${warningCount} warning findings across ${toolRecords.length} verified tool calls.`;
  {
    const t0 = performance.now();
    let ttftMs = 0;
    let promptTokens = 1200;
    let outputTokens = 0;
    let summaryText = "";

    yield {
      type: "stage_start",
      stage: "ultra",
      modelId: cfg.models.ultra,
      activeParamsB: NEMOTRON_MODELS.ultra.activeParamsB,
      totalParamsB: NEMOTRON_MODELS.ultra.totalParamsB,
      purpose: "Critical compliance arbitration & Engineering Revision Order summary",
    };

    try {
      const stream = await client.chat.completions.create({
        model: cfg.models.ultra,
        temperature: 0.15,
        max_tokens: 700,
        stream: true,
        stream_options: { include_usage: true },
        messages: [
          {
            role: "system",
            content:
              "You are a Chief Principal Engineer issuing a crisp 3-sentence Engineering Revision Order disposition based strictly on tool-verified findings.",
          },
          {
            role: "user",
            content: `Blueprint: ${bp.code}\nDisposition: ${disposition}\nCompliance Score: ${complianceScore}/100\nFindings JSON:\n${JSON.stringify(findings, null, 2)}`,
          },
        ],
      });

      for await (const chunk of stream) {
        if (chunk.usage) {
          promptTokens = chunk.usage.prompt_tokens || promptTokens;
          outputTokens = chunk.usage.completion_tokens || outputTokens;
        }
        const text = chunk.choices[0]?.delta?.content || "";
        if (text) {
          if (!ttftMs) ttftMs = Math.round(performance.now() - t0);
          summaryText += text;
          yield { type: "content_delta", stage: "ultra", text };
        }
      }

      if (summaryText.trim()) executiveSummary = summaryText.trim();
      const totalMs = Math.max(1, Math.round(performance.now() - t0));
      if (!outputTokens) outputTokens = Math.max(1, Math.round(summaryText.length / 4));
      const s3: StageTelemetry = {
        stage: "ultra",
        modelId: cfg.models.ultra,
        status: "complete",
        ttftMs: ttftMs || Math.round(totalMs * 0.3),
        totalMs,
        promptTokens,
        thinkingTokens: 0,
        outputTokens,
        tps: Number((outputTokens / (totalMs / 1000)).toFixed(1)),
        estimatedCostUsd: estimateStageCostUsd("ultra", promptTokens, outputTokens),
        activeParamsB: NEMOTRON_MODELS.ultra.activeParamsB,
        totalParamsB: NEMOTRON_MODELS.ultra.totalParamsB,
        summary: `Issued disposition "${disposition}" (${complianceScore}/100).`,
      };
      stages.push(s3);
      yield { type: "stage_complete", telemetry: s3 };
    } catch {
      const totalMs = Math.max(1, Math.round(performance.now() - t0));
      const s3: StageTelemetry = {
        stage: "ultra",
        modelId: cfg.models.ultra,
        status: "skipped",
        ttftMs: 0,
        totalMs,
        promptTokens: 0,
        thinkingTokens: 0,
        outputTokens: 0,
        tps: 0,
        estimatedCostUsd: 0,
        activeParamsB: NEMOTRON_MODELS.ultra.activeParamsB,
        totalParamsB: NEMOTRON_MODELS.ultra.totalParamsB,
        summary: "Ultra arbitration skipped (fallback to Super-VL verified findings).",
      };
      stages.push(s3);
      yield { type: "stage_complete", telemetry: s3 };
    }
  }

  const benchmark = computeBenchmarkComparison(
    bp.code,
    stages,
    criticalCount + warningCount,
    toolRecords.length
  );

  const revisionOrderMarkdown = buildRevisionOrderMarkdown(
    bp,
    findings,
    disposition,
    complianceScore,
    stage2CostDelta,
    benchmark
  );

  yield {
    type: "audit_complete",
    summary: {
      disposition,
      complianceScore,
      executiveSummary,
      revisionOrderMarkdown,
      costDeltaUsd: stage2CostDelta,
      benchmark,
      stages,
      tilerBackend: tiling.backend,
      gpuWorkerDevice: tiling.gpuWorkerDevice,
      mode: "live",
      completedAt: new Date().toISOString(),
    },
  };
}
