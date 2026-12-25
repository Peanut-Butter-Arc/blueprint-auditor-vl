import type { BlueprintCase } from "@/lib/types";

/**
 * REAL HARDWARE: Sumo 4WD V1 (86.0 x 74.0 mm, single-sided Top SMT, 1 oz Cu).
 * Source: C:\Users\Rulis\Downloads\PLACAS V2027\pcb
 *
 * Verified measurements extracted from sumo_4wd_v1.kicad_pcb & sumo_4wd_v1_drc.json:
 *   - 214 routed segments, 0 DRC errors, 0 unconnected, 3 real silk_overlap warnings!
 *   - BAT+ / VBAT_RAW = 1.50 mm (59.1 mil) -> PASSES IPC-2221 3.0 A stall!
 *   - M_FL1..M_RR2 = 1.20 mm (47.2 mil) -> PASSES IPC-2221 1.5 A motor channel!
 *   - 28 SMD parts across 9 JLCPCB Basic LCSC codes -> 1:1 reconciled PASS!
 */
export const sumoV1Blueprint: BlueprintCase = {
  id: "sumo-4wd-v1",
  code: "SUMO-4WD-V1",
  title: "Sumo 4WD V1 Carrier (86×74 mm Top SMT)",
  discipline: "PCB / Hardware",
  revision: "V1",
  isRealHardware: true,
  description:
    "Baseline single-sided Mini-Sumo 4WD PCB supporting LM2596/MP1584EN/Mini-360 bucks, thick 1.5 mm power traces, and 1.2 mm motor channels (3 silkscreen DRC warnings).",
  imagePublicPath: "/boards/sumo-v1-top.png",
  bottomImagePublicPath: "/boards/sumo-v1-bottom.png",
  width: 1154,
  height: 991,
  boardDimensionsMm: {
    width: 86.0,
    height: 74.0,
    areaMm2: 6364,
    layers: 2,
    copperOz: 1,
  },
  drcSummary: {
    errors: 0,
    unconnected: 0,
    silkOverlaps: 3,
    benignLibWarnings: 59,
    sampleViolations: [
      "[warning] silk_overlap: J_M_FR ↔ J_M_RR on F.Silkscreen",
      "[warning] silk_overlap: R2 ↔ Q2 reference on F.Silkscreen",
      "[warning] silk_overlap: J_M_RL ↔ J_M_FL on F.Silkscreen",
    ],
  },
  kicadSummary: {
    formatVersion: "8",
    netCount: 34,
    segmentCount: 214,
    viaCount: 38,
    footprintCount: 63,
    minPowerTraceMm: 1.2,
    netTrackWidthsMm: {
      "BAT+": { minMm: 1.5, maxMm: 1.5, minMil: 59.1, maxMil: 59.1, segments: 6 },
      VBAT_RAW: { minMm: 1.5, maxMm: 1.5, minMil: 59.1, maxMil: 59.1, segments: 5 },
      M_FL1: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 4 },
      M_FL2: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 4 },
      M_FR1: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 4 },
      M_FR2: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 4 },
    },
    footprints: [
      { ref: "U1", xMm: 12.7, yMm: 8.0, layer: "F.Cu" },
      { ref: "U2", xMm: 12.7, yMm: 46.5, layer: "F.Cu" },
      { ref: "U3", xMm: 43.18, yMm: 46.5, layer: "F.Cu" },
      { ref: "J_BAT", xMm: 67.0, yMm: 6.2, layer: "F.Cu" },
      { ref: "C_BULK1", xMm: 59.5, yMm: 14.5, layer: "F.Cu" },
      { ref: "C_BULK2", xMm: 46.5, yMm: 14.5, layer: "F.Cu" },
    ],
  },
  bomCsv: [
    "line_id,part_number,description,spec_rating,drawing_callout,qty,unit_cost_usd",
    "SMD-01,C14663,100nF MLCC Decoupling (Basic),0603 X7R 50V,C1-C6,6,0.01",
    "SMD-02,C15127,AO3401A Reverse-Polarity P-MOS,SOT-23-3 -30V -4A,Q1 Q2,2,0.09",
    "SMD-03,C15850,10uF MLCC Bulk SMD (Basic),0805 X5R 10V,C7-C11,5,0.04",
    "SMD-04,C8678,SS34 Schottky Anti-Backfeed,SMA 40V 3A,D3,1,0.08",
    "SMD-05,C2286,Red Power LED Indicator,0603 20mA,D1 D2,2,0.01",
    "SMD-06,C25779,33kΩ Voltage Divider Top,0603 1%,R1 R3,2,0.01",
    "SMD-07,C25804,10kΩ Pull-down / Divider Bot,0603 1%,R2 R4-R7,5,0.01",
    "SMD-08,C23162,4.7kΩ I2C Pull-ups,0603 1%,R8 R9,2,0.01",
    "SMD-09,C21190,1kΩ LED / RX Series,0603 1%,R10-R12,3,0.01",
    "THT-01,LM2596/MP1584/M360,Nested Buck Bay (Install ONE),2S→5.0V Adjustable,J_LM/MP/M360,1,1.20",
    "THT-02,CP-1000UF-16V,Electrolytic Bulk Anti-Reset,470-1000uF 16V D10mm,C_BULK1 C_BULK2,2,0.35",
    "THT-03,TERM-508-2P,2S LiPo Screw Terminal,5.08mm 2S 7.4-8.4V,J_BAT,1,0.40",
  ].join("\n"),
  bomItems: [
    {
      lineId: "THT-03",
      partNumber: "TERM-508-2P",
      description: "2S LiPo Screw Terminal + AO3401A Stage",
      specRating: "BAT+ 1.50 mm (59.1 mil) · 3.0 A OK",
      drawingCallout: "J_BAT / Q1 / Q2",
      qty: 1,
      unitCostUsd: 0.4,
      bboxNorm: [0.708, 0.062, 0.195, 0.285],
      boardSide: "top",
    },
    {
      lineId: "THT-01",
      partNumber: "LM2596/MP1584/M360",
      description: "Nested Buck Regulator Bay",
      specRating: "Install ONLY ONE module",
      drawingCallout: "J_LM_* / J_MP_*",
      qty: 1,
      unitCostUsd: 1.2,
      bboxNorm: [0.447, 0.14, 0.47, 0.422],
      boardSide: "top",
    },
    {
      lineId: "SMD-ALL",
      partNumber: "JLCPCB-BASIC-9",
      description: "JLCPCB Economic SMT (Top)",
      specRating: "28 parts · 9 Basic LCSC codes",
      drawingCallout: "D3 / C3 / R3 / R4",
      qty: 28,
      unitCostUsd: 0.03,
      bboxNorm: [0.365, 0.125, 0.115, 0.335],
      boardSide: "top",
    },
    {
      lineId: "MOT-L",
      partNumber: "TB6612FNG-L",
      description: "Left Dual H-Bridge + 1.20 mm Motor Traces",
      specRating: "47.2 mil Cu (1.5 A peak OK)",
      drawingCallout: "U2 / FL / RL",
      qty: 1,
      unitCostUsd: 2.1,
      bboxNorm: [0.155, 0.59, 0.248, 0.345],
      boardSide: "top",
    },
    {
      lineId: "MOT-R",
      partNumber: "TB6612FNG-R",
      description: "Right Headers (Silkscreen Overlap Warning)",
      specRating: "J_M_FR ↔ J_M_RR silk_overlap",
      drawingCallout: "FR / RR",
      qty: 1,
      unitCostUsd: 2.1,
      bboxNorm: [0.552, 0.84, 0.148, 0.105],
      boardSide: "top",
    },
  ],
  specMarkdown: `### Real KiCad Extraction & Engineering Rules — Sumo 4WD V1
- **Board:** 86.0 × 74.0 mm (6,364 mm²), 2-layer 1 oz Cu, single-sided Top SMT.
- **KiCad DRC:** \`0\` errors, \`0\` unconnected, **3 real \`silk_overlap\` warnings** (\`J_M_FR↔J_M_RR\`, \`R2↔Q2\`, \`J_M_RL↔J_M_FL\`).
- **IPC-2221 Power Bus:** \`BAT+\` and \`VBAT_RAW\` routed at **1.50 mm (59.1 mil)** — passes 3.0 A stall at ΔT=10°C.
- **IPC-2221 Motor Channels:** \`M_FL1..M_RR2\` routed at **1.20 mm (47.2 mil)** — passes 1.5 A channel stall with huge margin.
- **BOM Reconciliation:** 28 SMD components across 9 JLCPCB Basic LCSC codes (0 Extended).`,
  specClauses: [
    {
      id: "KICAD-DRC-SILK",
      standard: "KiCad DRC",
      title: "Silkscreen Legend Clearance",
      requirement: "Component courtyard silkscreen outlines should maintain ≥ 0.15 mm separation for legible assembly.",
    },
    {
      id: "IPC-2221-BAT",
      standard: "IPC-2221",
      title: "Main Battery Bus Ampacity (3.0 A Stall)",
      requirement: "BAT+/VBAT_RAW external 1 oz Cu traces require ≥ 56.1 mil (1.42 mm) at ΔT = 10°C.",
    },
    {
      id: "IPC-2221-MOT",
      standard: "IPC-2221",
      title: "Motor Channel Trace Width (1.5 A Peak)",
      requirement: "TB6612FNG outputs require ≥ 21.8 mil (0.55 mm) at ΔT = 10°C.",
    },
    {
      id: "PROC-JLCPCB-BASIC",
      standard: "JLCPCB SMT",
      title: "Economic Basic Parts Reconciliation",
      requirement: "All 28 Top SMD placements must reconcile 1:1 with the 9 Basic LCSC codes in jlcpcb_bom.csv.",
    },
  ],
  expectedFindingCount: 4,
};
