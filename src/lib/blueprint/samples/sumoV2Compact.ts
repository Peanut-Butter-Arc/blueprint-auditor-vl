import type { BlueprintCase } from "@/lib/types";

/**
 * REAL HARDWARE: Sumo V2 Compact (94.0 x 36.0 mm, double-sided FR-4, 1 oz Cu).
 * Source: C:\Users\Rulis\Downloads\PLACAS V2027\pcb_v2
 *
 * Verified measurements extracted from sumo_v2_compact.kicad_pcb & sumo_v2_compact_drc.json:
 *   - 672 A* routed segments, 90 vias, 0 DRC errors, 0 unconnected, 0 silk_overlap (51 benign lib warnings)
 *   - BAT+/VBAT_RAW/VBAT_PROT narrowed to 0.25-0.50 mm (9.8-19.7 mil) -> IPC-2221 FAIL at 3.0 A stall!
 *   - M_FL1..M_RR2 motor traces narrowed to 0.25-0.45 mm (9.8-17.7 mil) -> IPC-2221 FAIL at 1.5 A stall!
 *   - Bottom MP1584EN (17.0 mm) sits inside U2 socket rows (17.78 mm) -> 0.39 mm/side clearance!
 *   - Bottom C_BULK1/2 (16V electrolytic on 8.4V max 2S LiPo = 47.5% margin) + 28 JLCPCB Basic SMD parts -> PASS!
 */
export const sumoV2CompactBlueprint: BlueprintCase = {
  id: "sumo-v2-compact",
  code: "SUMO-V2-COMPACT",
  title: "Sumo 4WD V2 Compact (94×36 mm Double-Sided)",
  discipline: "PCB / Hardware",
  revision: "V2 Compact",
  isRealHardware: true,
  description:
    "Your real compact Mini-Sumo 4WD carrier PCB (−46.8% area vs V1). ESP32-C3 + 2× TB6612FNG on Top, MP1584EN/Mini-360 buck + 28 JLCPCB Basic SMD parts on Bottom.",
  imagePublicPath: "/boards/sumo-v2-top.png",
  bottomImagePublicPath: "/boards/sumo-v2-bottom.png",
  width: 951,
  height: 381,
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
    benignLibWarnings: 51,
  },
  kicadSummary: {
    formatVersion: "10",
    netCount: 34,
    segmentCount: 672,
    viaCount: 90,
    footprintCount: 55,
    minPowerTraceMm: 0.25,
    netTrackWidthsMm: {
      "BAT+": { minMm: 0.25, maxMm: 0.5, minMil: 9.8, maxMil: 19.7, segments: 24 },
      VBAT_RAW: { minMm: 0.25, maxMm: 0.5, minMil: 9.8, maxMil: 19.7, segments: 18 },
      VBAT_PROT: { minMm: 0.25, maxMm: 0.5, minMil: 9.8, maxMil: 19.7, segments: 32 },
      "+5V_REG": { minMm: 0.25, maxMm: 0.5, minMil: 9.8, maxMil: 19.7, segments: 21 },
      M_FL1: { minMm: 0.25, maxMm: 0.45, minMil: 9.8, maxMil: 17.7, segments: 14 },
      M_FL2: { minMm: 0.25, maxMm: 0.45, minMil: 9.8, maxMil: 17.7, segments: 14 },
      M_FR1: { minMm: 0.25, maxMm: 0.45, minMil: 9.8, maxMil: 17.7, segments: 14 },
      M_FR2: { minMm: 0.25, maxMm: 0.45, minMil: 9.8, maxMil: 17.7, segments: 14 },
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
    "THT-01,MP1584EN,Mini Buck 2S→5.0V (Bottom),22×17mm under U2,J_MP_*,1,1.20",
    "THT-02,CP-1000UF-16V,Electrolytic Bulk Anti-Reset,470-1000uF 16V D10mm,C_BULK1 C_BULK2,2,0.35",
    "THT-03,TERM-508-2P,2S LiPo Screw Terminal,5.08mm 2S 7.4-8.4V,J_BAT,1,0.40",
  ].join("\n"),
  bomItems: [
    {
      lineId: "THT-03",
      partNumber: "TERM-508-2P",
      description: "2S LiPo Screw Terminal + Power Bus",
      specRating: "7.4V nom / 8.4V max · 3.0A stall",
      drawingCallout: "J_BAT / BAT+",
      qty: 1,
      unitCostUsd: 0.4,
      bboxNorm: [0.415, 0.72, 0.278, 0.22],
      boardSide: "top",
    },
    {
      lineId: "SMD-02",
      partNumber: "C15127",
      description: "AO3401A Reverse-Polarity P-MOSFET",
      specRating: "SOT-23-3 · -30V -4A (Bottom)",
      drawingCallout: "Q1 Q2",
      qty: 2,
      unitCostUsd: 0.09,
      bboxNorm: [0.455, 0.43, 0.115, 0.17],
      boardSide: "bottom",
    },
    {
      lineId: "SMD-04",
      partNumber: "C8678",
      description: "SS34 Schottky Anti-Backfeed Diode",
      specRating: "SMA 40V 3A (Bottom)",
      drawingCallout: "D3",
      qty: 1,
      unitCostUsd: 0.08,
      bboxNorm: [0.46, 0.16, 0.09, 0.14],
      boardSide: "bottom",
    },
    {
      lineId: "THT-01",
      partNumber: "MP1584EN",
      description: "Bottom Buck Regulator (under U2)",
      specRating: "17.0mm wide inside 17.78mm rows",
      drawingCallout: "J_MP_* / U2",
      qty: 1,
      unitCostUsd: 1.2,
      bboxNorm: [0.678, 0.175, 0.222, 0.44],
      boardSide: "bottom",
    },
    {
      lineId: "THT-02",
      partNumber: "CP-1000UF-16V",
      description: "Anti-Reset Bulk Electrolytic Caps",
      specRating: "470-1000µF 16V ≥ 40% derating",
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
      specRating: "28 parts · 9 Basic LCSC codes",
      drawingCallout: "Bottom SMD Bank",
      qty: 28,
      unitCostUsd: 0.03,
      bboxNorm: [0.35, 0.16, 0.24, 0.5],
      boardSide: "bottom",
    },
  ],
  specMarkdown: `### Real KiCad Extraction & Engineering Rules — Sumo V2 Compact
- **Board:** 94.0 × 36.0 mm (3,384 mm², **−46.8% vs V1**), 2-layer 1 oz external Cu.
- **KiCad 10 DRC:** \`0\` errors, \`0\` unconnected nets, \`0\` \`silk_overlap\` (fixed all 3 from V1).
- **IPC-2221 Power Bus (` + "`BAT+ / VBAT_RAW`" + `):** Autorouter A* narrowed segments to **0.25–0.50 mm (9.8–19.7 mil)**. Must carry 3.0 A 4WD stall current at ΔT=10°C (≥ 56.1 mil / 1.42 mm).
- **IPC-2221 Motor Channels (` + "`M_FL1..M_RR2`" + `):** Autorouter narrowed traces from V1's 1.20 mm down to **0.25–0.45 mm (9.8–17.7 mil)**. Must carry 1.5 A TB6612FNG stall peak (≥ 21.8 mil / 0.55 mm).
- **DFM Mechanical Clearance (` + "`MP1584EN`" + ` under ` + "`U2`" + `):** 17.0 mm wide buck sits between 17.78 mm socket rows → **0.39 mm/side** to THT pins (< 1.0 mm recommended; flush-trim + Kapton tape mandatory).
- **Electrolytic Derating:** ` + "`C_BULK1/2`" + ` rated 16 V on 8.4 V max 2S LiPo = 47.5% margin (≥ 40% required).`,
  specClauses: [
    {
      id: "IPC-2221-BAT",
      standard: "IPC-2221",
      title: "Main Battery Bus Ampacity (3.0 A Stall)",
      requirement: "External 1 oz Cu BAT+/VBAT_RAW traces carrying 3.0 A stall current require ≥ 56.1 mil (1.42 mm) at ΔT = 10°C.",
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
      requirement: "Maintain ≥ 1.0 mm lateral insulation clearance from MP1584EN edges to adjacent U2 solder tails (or insulate with Kapton).",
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
