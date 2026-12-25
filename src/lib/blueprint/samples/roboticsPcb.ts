import type { BlueprintCase } from "@/lib/types";

/**
 * PCB-NV-209 Rev B — Edge AI Jetson Orin Carrier PCB Schematic (1600 x 1000).
 * Planted Discrepancies (pixel-accurate normalized bboxNorm = [x/1600, y/1000, w/1600, h/1000]):
 *   1. U1 5V/8A Buck -> J1 Jetson Trace: labeled "15 mil / 1 oz Cu" -> IPC-2221 CRITICAL (needs ≥ 208.6 mil @ ΔT=10°C)
 *   2. C1/C2 24V Input Decoupling Caps: BOM "25V rated" on 24V rail -> 4% margin vs 50% derating CRITICAL
 *   3. U3 CAN-FD Bus missing R14 120Ω termination resistor listed in BOM -> WARNING
 *   4. U2 3.3V Sensor LDO C3 decoupling cap (10V on 3.3V rail) -> VERIFIED
 */
const ROBOTICS_PCB_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">
  <defs>
    <pattern id="pcb-grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <circle cx="16" cy="16" r="1" fill="#1e3a2f"/>
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#10241d" stroke-width="0.6"/>
    </pattern>
  </defs>

  <rect width="1600" height="1000" fill="#071310"/>
  <rect x="20" y="20" width="1560" height="960" fill="url(#pcb-grid)" stroke="#2c5c46" stroke-width="2"/>
  <rect x="30" y="30" width="1540" height="940" fill="none" stroke="#76b900" stroke-width="1" stroke-opacity="0.45"/>

  <!-- Header -->
  <text x="64" y="84" font-family="monospace" font-size="22" font-weight="bold" fill="#e2e8f0">SCHEMATIC PCB-NV-209 · EDGE AI JETSON ORIN CARRIER BOARD</text>
  <text x="64" y="108" font-family="monospace" font-size="13" fill="#76b900">4-LAYER FR-4 · 1 oz EXTERNAL CU · IPC-2221 / 50% MLCC DERATING · REV B</text>

  <!-- 24V Input Stage & C1/C2 Decoupling Caps (DERATING VIOLATION) -->
  <rect x="90" y="185" width="380" height="300" rx="8" fill="#0d1f19" stroke="#f43f5e" stroke-width="2"/>
  <text x="114" y="218" font-family="monospace" font-size="15" font-weight="bold" fill="#fda4af">24V DC INPUT &amp; DECOUPLING STAGE</text>
  <!-- Power rail line -->
  <line x1="120" y1="270" x2="430" y2="270" stroke="#f59e0b" stroke-width="4"/>
  <text x="120" y="256" font-family="monospace" font-size="13" font-weight="bold" fill="#fbbf24">VIN_24V_RAIL (24.0V NOM)</text>
  <!-- C1 -->
  <line x1="215" y1="270" x2="215" y2="335" stroke="#cbd5e1" stroke-width="2.5"/>
  <line x1="190" y1="335" x2="240" y2="335" stroke="#f43f5e" stroke-width="4"/>
  <line x1="190" y1="348" x2="240" y2="348" stroke="#f43f5e" stroke-width="4"/>
  <line x1="215" y1="348" x2="215" y2="405" stroke="#cbd5e1" stroke-width="2.5"/>
  <line x1="198" y1="405" x2="232" y2="405" stroke="#64748b" stroke-width="2.5"/>
  <text x="215" y="432" font-family="monospace" font-size="13" font-weight="bold" fill="#fda4af" text-anchor="middle">C1 · 22µF</text>
  <text x="215" y="452" font-family="monospace" font-size="12" fill="#fecdd3" text-anchor="middle">MLCC 25V</text>
  <!-- C2 -->
  <line x1="345" y1="270" x2="345" y2="335" stroke="#cbd5e1" stroke-width="2.5"/>
  <line x1="320" y1="335" x2="370" y2="335" stroke="#f43f5e" stroke-width="4"/>
  <line x1="320" y1="348" x2="370" y2="348" stroke="#f43f5e" stroke-width="4"/>
  <line x1="345" y1="348" x2="345" y2="405" stroke="#cbd5e1" stroke-width="2.5"/>
  <line x1="328" y1="405" x2="362" y2="405" stroke="#64748b" stroke-width="2.5"/>
  <text x="345" y="432" font-family="monospace" font-size="13" font-weight="bold" fill="#fda4af" text-anchor="middle">C2 · 22µF</text>
  <text x="345" y="452" font-family="monospace" font-size="12" fill="#fecdd3" text-anchor="middle">MLCC 25V</text>

  <!-- Feed from 24V to U1 -->
  <line x1="470" y1="270" x2="560" y2="270" stroke="#f59e0b" stroke-width="4"/>

  <!-- U1 5V/8A Buck Converter -->
  <rect x="560" y="210" width="240" height="230" rx="6" fill="#10241d" stroke="#38bdf8" stroke-width="2.5"/>
  <text x="680" y="254" font-family="monospace" font-size="22" font-weight="bold" fill="#38bdf8" text-anchor="middle">U1</text>
  <text x="680" y="286" font-family="monospace" font-size="14" font-weight="bold" fill="#e2e8f0" text-anchor="middle">5V / 8A BUCK REG</text>
  <text x="680" y="314" font-family="monospace" font-size="12" fill="#94a3b8" text-anchor="middle">TPS548B28 · SYNC</text>
  <text x="680" y="346" font-family="monospace" font-size="12" fill="#76b900" text-anchor="middle">I_OUT_MAX = 8.0 A</text>
  <text x="680" y="376" font-family="monospace" font-size="11" fill="#cbd5e1" text-anchor="middle">V_OUT = 5.0V ±1%</text>
  <text x="680" y="408" font-family="monospace" font-size="11" fill="#94a3b8" text-anchor="middle">ΔT LIMIT: 10°C EXT</text>

  <!-- CRITICAL TRACE: U1 -> J1 Jetson Header labeled 15 mil / 1 oz Cu -->
  <line x1="800" y1="315" x2="1150" y2="315" stroke="#f43f5e" stroke-width="5"/>
  <rect x="822" y="232" width="305" height="72" rx="5" fill="#2a0f18" stroke="#f43f5e" stroke-width="2"/>
  <text x="974" y="258" font-family="monospace" font-size="14" font-weight="bold" fill="#fda4af" text-anchor="middle">NET: 5V_JETSON_PWR (8.0 A)</text>
  <text x="974" y="282" font-family="monospace" font-size="15" font-weight="bold" fill="#f43f5e" text-anchor="middle">TRACE: 15 mil / 1 oz Cu (L1)</text>
  <text x="974" y="342" font-family="monospace" font-size="11" fill="#fecdd3" text-anchor="middle">IPC-2221 THERMAL CHECK REQUIRED</text>

  <!-- J1 Jetson Orin Header -->
  <rect x="1150" y="190" width="340" height="270" rx="6" fill="#0d1f19" stroke="#76b900" stroke-width="2.5"/>
  <text x="1320" y="234" font-family="monospace" font-size="22" font-weight="bold" fill="#76b900" text-anchor="middle">J1 · JETSON ORIN</text>
  <text x="1320" y="264" font-family="monospace" font-size="13" fill="#e2e8f0" text-anchor="middle">260-PIN SO-DIMM CARRIER</text>
  <g font-family="monospace" font-size="12" fill="#cbd5e1">
    <text x="1178" y="318">PIN 1-8  : 5V_MAIN (8A MAX)</text>
    <text x="1178" y="346">PIN 9-12 : GND RETURN</text>
    <text x="1178" y="374">PIN 42   : CAN0_TX / RX</text>
    <text x="1178" y="402">PIN 68   : 3V3_SENSOR_IO</text>
    <text x="1178" y="430">PIN 90   : I2C_IMU_BUS</text>
  </g>

  <!-- U2 3.3V Sensor LDO (VERIFIED) -->
  <rect x="90" y="570" width="440" height="250" rx="8" fill="#0c2419" stroke="#22c55e" stroke-width="2"/>
  <text x="118" y="604" font-family="monospace" font-size="15" font-weight="bold" fill="#86efac">U2 · 3.3V SENSOR LDO RAIL (COMPLIANT)</text>
  <rect x="128" y="632" width="160" height="120" rx="5" fill="#10241d" stroke="#22c55e" stroke-width="1.8"/>
  <text x="208" y="675" font-family="monospace" font-size="18" font-weight="bold" fill="#86efac" text-anchor="middle">U2</text>
  <text x="208" y="702" font-family="monospace" font-size="12" fill="#e2e8f0" text-anchor="middle">3.3V / 500mA</text>
  <text x="208" y="724" font-family="monospace" font-size="11" fill="#bbf7d0" text-anchor="middle">TRACE: 30 mil</text>
  <!-- C3 -->
  <line x1="288" y1="680" x2="395" y2="680" stroke="#22c55e" stroke-width="2.5"/>
  <line x1="395" y1="680" x2="395" y2="718" stroke="#cbd5e1" stroke-width="2"/>
  <line x1="375" y1="718" x2="415" y2="718" stroke="#22c55e" stroke-width="3.5"/>
  <line x1="375" y1="728" x2="415" y2="728" stroke="#22c55e" stroke-width="3.5"/>
  <line x1="395" y1="728" x2="395" y2="765" stroke="#cbd5e1" stroke-width="2"/>
  <text x="395" y="788" font-family="monospace" font-size="12" fill="#86efac" text-anchor="middle">C3 · 10µF / 10V</text>
  <text x="395" y="806" font-family="monospace" font-size="10" fill="#bbf7d0" text-anchor="middle">67% DERATING OK</text>

  <!-- U3 CAN-FD Bus Missing R14 Termination Resistor (WARNING) -->
  <rect x="610" y="570" width="440" height="250" rx="8" fill="#1b1810" stroke="#f59e0b" stroke-width="2" stroke-dasharray="8 5"/>
  <text x="636" y="604" font-family="monospace" font-size="15" font-weight="bold" fill="#fcd34d">U3 · CAN-FD TRANSCEIVER BUS</text>
  <rect x="640" y="638" width="155" height="122" rx="5" fill="#111827" stroke="#f59e0b" stroke-width="1.8"/>
  <text x="718" y="680" font-family="monospace" font-size="18" font-weight="bold" fill="#fcd34d" text-anchor="middle">U3</text>
  <text x="718" y="706" font-family="monospace" font-size="12" fill="#e2e8f0" text-anchor="middle">TCAN1044V</text>
  <text x="718" y="728" font-family="monospace" font-size="11" fill="#94a3b8" text-anchor="middle">5 Mbps CAN-FD</text>
  <!-- Open lines where R14 should sit -->
  <line x1="795" y1="670" x2="980" y2="670" stroke="#38bdf8" stroke-width="2.5"/>
  <line x1="795" y1="735" x2="980" y2="735" stroke="#38bdf8" stroke-width="2.5"/>
  <text x="992" y="675" font-family="monospace" font-size="11" fill="#38bdf8">CANH</text>
  <text x="992" y="740" font-family="monospace" font-size="11" fill="#38bdf8">CANL</text>
  <!-- Dashed empty footprint -->
  <rect x="875" y="680" width="76" height="46" rx="4" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 4"/>
  <text x="913" y="707" font-family="monospace" font-size="11" font-weight="bold" fill="#fcd34d" text-anchor="middle">NO R14</text>
  <text x="830" y="794" font-family="monospace" font-size="12" fill="#fde68a" text-anchor="middle">MISSING 120Ω TERM (LISTED IN BOM-05)</text>

  <!-- CAD Title Block -->
  <rect x="1110" y="650" width="440" height="295" fill="#071310" stroke="#2c5c46" stroke-width="2"/>
  <line x1="1110" y1="715" x2="1550" y2="715" stroke="#2c5c46" stroke-width="1.5"/>
  <line x1="1110" y1="805" x2="1550" y2="805" stroke="#2c5c46" stroke-width="1.5"/>
  <text x="1132" y="690" font-family="monospace" font-size="17" font-weight="bold" fill="#76b900">BLUEPRINTAUDITOR HARDWARE</text>
  <text x="1132" y="746" font-family="monospace" font-size="11" fill="#64748b">SCHEMATIC ID</text>
  <text x="1132" y="778" font-family="monospace" font-size="22" font-weight="bold" fill="#f8fafc">PCB-NV-209 REV B</text>
  <text x="1132" y="838" font-family="monospace" font-size="11" fill="#64748b">SPECIFICATIONS</text>
  <text x="1132" y="866" font-family="monospace" font-size="13" fill="#cbd5e1">IPC-2221 EXT ΔT=10°C · 1 oz CU</text>
  <text x="1132" y="892" font-family="monospace" font-size="13" fill="#cbd5e1">50% MLCC VOLTAGE DERATING</text>
  <text x="1132" y="922" font-family="monospace" font-size="12" fill="#76b900">TARGET: NVIDIA JETSON ORIN NX</text>
</svg>`;

export const roboticsPcbBlueprint: BlueprintCase = {
  id: "pcb-nv-209-jetson-carrier",
  code: "PCB-NV-209 Rev B",
  title: "Edge AI Jetson Orin Carrier PCB Schematic",
  discipline: "PCB / Hardware",
  revision: "Rev B",
  description:
    "Robotics carrier board power & bus schematic covering 24V input MLCC decoupling, 5V/8A buck power trace to Jetson Orin J1, 3.3V sensor LDO, and CAN-FD transceiver.",
  svgContent: ROBOTICS_PCB_SVG,
  width: 1600,
  height: 1000,
  bomCsv: [
    "line_id,part_number,description,spec_rating,drawing_callout,qty,unit_cost_usd",
    "BOM-01,GRM31CR61E226K,Input MLCC Decoupling Cap,22uF 25V X5R 1206,C1 C2,2,0.85",
    "BOM-02,TPS548B28RWWR,Synchronous Buck Converter,5V 8A Output,U1,1,6.40",
    "BOM-03,CONN-260-SODIMM,Jetson Orin SO-DIMM Header,260-pin 5V/8A,J1,1,14.50",
    "BOM-04,LD39050PU33R,Low-Noise Sensor LDO,3.3V 500mA + 10V Cap C3,U2 C3,1,1.90",
    "BOM-05,RC0603FR-07120RL,CAN-FD Termination Resistor,120 Ohm 1% 0603,R14,1,0.45",
    "BOM-06,TCAN1044VDRBRQ1,CAN-FD Transceiver IC,5 Mbps 3.3V/5V,U3,1,2.75",
  ].join("\n"),
  bomItems: [
    {
      lineId: "BOM-01",
      partNumber: "GRM31CR61E226K",
      description: "Input MLCC Decoupling Cap",
      specRating: "22uF 25V X5R 1206",
      drawingCallout: "C1 C2",
      qty: 2,
      unitCostUsd: 0.85,
      bboxNorm: [0.056, 0.185, 0.238, 0.3],
    },
    {
      lineId: "BOM-02",
      partNumber: "TPS548B28RWWR",
      description: "Synchronous Buck Converter",
      specRating: "5V 8A Output",
      drawingCallout: "U1",
      qty: 1,
      unitCostUsd: 6.4,
      bboxNorm: [0.35, 0.21, 0.15, 0.23],
    },
    {
      lineId: "BOM-03",
      partNumber: "CONN-260-SODIMM",
      description: "Jetson Orin SO-DIMM Header",
      specRating: "260-pin 5V/8A",
      drawingCallout: "J1",
      qty: 1,
      unitCostUsd: 14.5,
      bboxNorm: [0.718, 0.19, 0.212, 0.27],
    },
    {
      lineId: "BOM-04",
      partNumber: "LD39050PU33R",
      description: "Low-Noise Sensor LDO",
      specRating: "3.3V 500mA + 10V Cap C3",
      drawingCallout: "U2 C3",
      qty: 1,
      unitCostUsd: 1.9,
      bboxNorm: [0.056, 0.57, 0.275, 0.25],
    },
    {
      lineId: "BOM-05",
      partNumber: "RC0603FR-07120RL",
      description: "CAN-FD Termination Resistor",
      specRating: "120 Ohm 1% 0603",
      drawingCallout: "R14",
      qty: 1,
      unitCostUsd: 0.45,
      bboxNorm: [0.381, 0.57, 0.275, 0.25],
    },
    {
      lineId: "BOM-06",
      partNumber: "TCAN1044VDRBRQ1",
      description: "CAN-FD Transceiver IC",
      specRating: "5 Mbps 3.3V/5V",
      drawingCallout: "U3",
      qty: 1,
      unitCostUsd: 2.75,
      bboxNorm: [0.4, 0.638, 0.097, 0.122],
    },
  ],
  specMarkdown: `### Hardware Design Rules — PCB-NV-209
- **IPC-2221 External Layer Trace Sizing:** External copper traces (1 oz = 1.378 mil) carrying high DC current must satisfy \`I = 0.048 × ΔT^0.44 × A^0.725\` at ΔT = 10°C.
- **MLCC Voltage Derating Policy (HW-DER-50):** All ceramic decoupling capacitors on power rails must maintain ≥ 50% voltage headroom (\`V_rated ≥ 2 × V_rail\`).
- **CAN-FD Termination (ISO 11898-2):** Transceiver bus lines require a 120 Ω split/differential termination resistor (` + "`R14`" + `) populated on schematic and matched to BOM.`,
  specClauses: [
    {
      id: "IPC-2221-EXT",
      standard: "IPC-2221",
      title: "High-Current Trace Ampacity",
      requirement: "External 1 oz Cu trace carrying 8 A at ΔT = 10°C requires ≥ 208.6 mil width (15 mil is >6× overloaded).",
    },
    {
      id: "HW-DER-50",
      standard: "Enterprise Derating",
      title: "50% MLCC Voltage Margin",
      requirement: "Capacitors on a 24 V rail require ≥ 48 V rating (recommend 50 V X7R). 25 V MLCCs fail reliability audit.",
    },
    {
      id: "ISO-11898-2",
      standard: "ISO 11898-2",
      title: "CAN-FD 120Ω Termination",
      requirement: "Differential CANH/CANL lines require R14 (120 Ω) depicted on schematic to reconcile with BOM-05.",
    },
  ],
  expectedFindingCount: 4,
};
