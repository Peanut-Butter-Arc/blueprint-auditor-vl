import type { BlueprintCase } from "@/lib/types";

/**
 * REAL HARDWARE: Sumo V2.1 FIXED (94.0 x 36.0 mm, double-sided FR-4, 1 oz Cu).
 * Source: C:\Users\Rulis\Downloads\PLACAS V2027\pcb_v2_fixed
 *
 * Closes the full hardware verification loop (V1 -> V2 -> V2.1 Fixed):
 *   - Real KiCad 10 DRC: 0 errors, 0 unconnected, 0 silk_overlap (55 benign lib warnings)
 *   - 1,218 copper segments, 92 vias, 34 nets, 55 footprints
 *   - Power netclass (`BAT+`, `VBAT_RAW`, `VBAT_PROT`, `+5V_REG`, `5V_SW`) = 1.50 mm (59.1 mil) -> PASSES 3.0 A stall!
 *   - Motor netclass (`M_FL1..M_RR2`) = 1.20 mm (47.2 mil) -> PASSES 1.5 A stall with +116% margin!
 *   - Bottom Mini-360 buck (17.0 x 11.0 mm) clears U2 pin rows by 3.39 mm/side -> PASSES DFM!
 *   - Bottom C_BULK1/2 (16V on 8.4V max 2S LiPo = 47.5% margin) + 28 JLCPCB Basic SMD parts -> 100/100 APPROVED!
 */
export const sumoV21FixedBlueprint: BlueprintCase = {
  id: "sumo-v2-1-fixed",
  code: "SUMO-V2.1-FIXED",
  title: "Sumo 4WD V2.1 Fixed (94×36 mm · 100/100 JLCPCB Ready)",
  discipline: "PCB / Hardware",
  revision: "V2.1 Fixed",
  isRealHardware: true,
  description:
    "Verified revision closing every BlueprintAuditor VL finding from V2: 1.50 mm power buses, 1.20 mm motor channels, zero 0.25 mm neckdowns, compact Mini-360 buck (3.39 mm/side clearance), and 0 KiCad 10 DRC errors.",
  imagePublicPath: "/boards/sumo-v2-1-fixed-top.png",
  bottomImagePublicPath: "/boards/sumo-v2-1-fixed-bottom.png",
  width: 822,
  height: 344,
  boardDimensionsMm: {
    width: 94.0,
    height: 36.0,
    areaMm2: 3384,
    layers: 2,
    copperOz: 1,
  },
  drcSummary: {
    errors: 0,
    unconnected: 0,
    silkOverlaps: 0,
    benignLibWarnings: 55,
  },
  kicadSummary: {
    formatVersion: "20240108",
    netCount: 34,
    segmentCount: 1218,
    viaCount: 92,
    footprintCount: 55,
    minPowerTraceMm: 1.2,
    netTrackWidthsMm: {
      "BAT+": { minMm: 1.5, maxMm: 1.5, minMil: 59.1, maxMil: 59.1, segments: 3 },
      VBAT_RAW: { minMm: 1.5, maxMm: 1.5, minMil: 59.1, maxMil: 59.1, segments: 16 },
      VBAT_PROT: { minMm: 1.5, maxMm: 1.5, minMil: 59.1, maxMil: 59.1, segments: 88 },
      "+5V_REG": { minMm: 1.5, maxMm: 1.5, minMil: 59.1, maxMil: 59.1, segments: 60 },
      "5V_SW": { minMm: 1.5, maxMm: 1.5, minMil: 59.1, maxMil: 59.1, segments: 84 },
      M_FL1: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 12 },
      M_FL2: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 8 },
      M_RL1: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 12 },
      M_RL2: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 14 },
      M_FR1: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 12 },
      M_FR2: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 8 },
      M_RR1: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 12 },
      M_RR2: { minMm: 1.2, maxMm: 1.2, minMil: 47.2, maxMil: 47.2, segments: 16 },
    },
    footprints: [
      { ref: "U1", xMm: 39.37, yMm: 5.08, layer: "F.Cu" },
      { ref: "U2", xMm: 8.89, yMm: 5.08, layer: "F.Cu" },
      { ref: "U3", xMm: 67.31, yMm: 5.08, layer: "F.Cu" },
      { ref: "J_BAT", xMm: 41.91, yMm: 31.21, layer: "F.Cu" },
      { ref: "J_MP_INP", xMm: 24.13, yMm: 10.16, layer: "B.Cu" },
      { ref: "C_BULK1", xMm: 71.0, yMm: 13.97, layer: "B.Cu" },
      { ref: "C_BULK2", xMm: 81.8, yMm: 13.97, layer: "B.Cu" },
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
    "THT-01,MINI-360,Compact Buck 2S→5.0V (Bottom),17×11mm (3.39mm/side clr),J_MP_*,1,0.95",
    "THT-02,CP-1000UF-16V,Electrolytic Bulk Anti-Reset,470-1000uF 16V D10mm,C_BULK1 C_BULK2,2,0.35",
    "THT-03,TERM-508-2P,2S LiPo Screw Terminal,5.08mm 2S 7.4-8.4V · 1.50mm bus,J_BAT,1,0.40",
  ].join("\n"),
  bomItems: [
    {
      lineId: "THT-03",
      partNumber: "TERM-508-2P",
      description: "2S LiPo Screw Terminal + 1.50 mm Power Bus",
      specRating: "BAT+ / VBAT_RAW 1.50 mm (59.1 mil) · PASS",
      drawingCallout: "J_BAT / BAT+ / VBAT_PROT",
      qty: 1,
      unitCostUsd: 0.4,
      bboxNorm: [0.415, 0.72, 0.278, 0.22],
      boardSide: "top",
    },
    {
      lineId: "MOT-ALL",
      partNumber: "TB6612FNG-4WD",
      description: "Dual H-Bridge + 1.20 mm Motor Channels",
      specRating: "M_FL1..M_RR2 1.20 mm (47.2 mil) · +116% margin",
      drawingCallout: "U2 / U3 / FL..RR",
      qty: 2,
      unitCostUsd: 2.1,
      bboxNorm: [0.08, 0.545, 0.23, 0.38],
      boardSide: "top",
    },
    {
      lineId: "THT-01",
      partNumber: "MINI-360",
      description: "Compact Bottom Buck Regulator (under U2)",
      specRating: "11.0 mm wide inside 17.78 mm rows → 3.39 mm/side",
      drawingCallout: "J_MP_* / MINI-360",
      qty: 1,
      unitCostUsd: 0.95,
      bboxNorm: [0.678, 0.23, 0.215, 0.34],
      boardSide: "bottom",
    },
    {
      lineId: "THT-02",
      partNumber: "CP-1000UF-16V",
      description: "Anti-Reset Bulk Electrolytic Caps",
      specRating: "470-1000µF 16V · 47.5% derating PASS",
      drawingCallout: "C_BULK1 C_BULK2",
      qty: 2,
      unitCostUsd: 0.35,
      bboxNorm: [0.068, 0.205, 0.252, 0.325],
      boardSide: "bottom",
    },
    {
      lineId: "SMD-ALL",
      partNumber: "JLCPCB-BASIC-9",
      description: "JLCPCB Economic SMT (Bottom)",
      specRating: "28 parts · 9 Basic LCSC codes · 0 Extended",
      drawingCallout: "Bottom SMD Bank",
      qty: 28,
      unitCostUsd: 0.03,
      bboxNorm: [0.35, 0.16, 0.24, 0.5],
      boardSide: "bottom",
    },
  ],
  specMarkdown: `### Real KiCad 10 Verification — Sumo V2.1 Fixed (100/100 APPROVED)
- **Board:** 94.0 × 36.0 mm (3,384 mm², **−46.8% vs V1**), 2-layer 1 oz external Cu.
- **KiCad 10 DRC:** \`0\` errors, \`0\` unconnected nets, \`0\` \`silk_overlap\`, \`0\` \`hole_to_hole\`.
- **IPC-2221 Power Bus (\`BAT+ / VBAT_RAW / VBAT_PROT / +5V_REG / 5V_SW\`):** Uniform **1.50 mm (59.1 mil)** across all 251 power segments (zero 0.25 mm neckdowns!) — passes 3.0 A stall at ΔT=10°C (min 1.42 mm / 56.1 mil).
- **IPC-2221 Motor Channels (\`M_FL1..M_RR2\`):** Uniform **1.20 mm (47.2 mil)** across all 94 motor segments — passes 1.5 A stall peak with +116% margin (min 0.55 mm / 21.8 mil).
- **DFM Mechanical Clearance (\`MINI-360\` under \`U2\`):** Switched to 11.0 mm wide Mini-360 → **3.39 mm/side** clearance to U2 THT pins (≥ 1.0 mm required).
- **Electrolytic Derating & JLCPCB BOM:** \`C_BULK1/2\` 16 V on 8.4 V max (47.5% margin) + 28/28 Basic SMD parts.`,
  specClauses: [
    {
      id: "IPC-2221-BAT",
      standard: "IPC-2221",
      title: "Main Battery Bus Ampacity (3.0 A Stall)",
      requirement: "External 1 oz Cu BAT+/VBAT_RAW/VBAT_PROT traces carrying 3.0 A stall require ≥ 56.1 mil (1.42 mm) at ΔT = 10°C.",
    },
    {
      id: "IPC-2221-MOT",
      standard: "IPC-2221",
      title: "Motor Channel Trace Width (1.5 A Peak)",
      requirement: "TB6612FNG motor outputs M_FL1..M_RR2 carrying 1.5 A require ≥ 21.8 mil (0.55 mm) at ΔT = 10°C.",
    },
    {
      id: "DFM-THT-CLEAR",
      standard: "Assembly DFM",
      title: "Bottom Buck vs U2 Through-Hole Pins",
      requirement: "Maintain ≥ 1.0 mm lateral insulation clearance from buck module edges to adjacent U2 solder tails.",
    },
    {
      id: "DER-CAP-16V",
      standard: "Derating Policy",
      title: "Bulk Capacitor 2S LiPo Margin",
      requirement: "Electrolytic bulk caps on 8.4 V max 2S LiPo rail must retain ≥ 40% voltage headroom (≥ 14 V rating).",
    },
  ],
  expectedFindingCount: 4,
};
