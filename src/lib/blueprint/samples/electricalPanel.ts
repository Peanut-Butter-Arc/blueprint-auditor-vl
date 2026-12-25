import type { BlueprintCase } from "@/lib/types";

/**
 * E-402 Rev C — Industrial 480V 3-Phase Motor Control Panel (1600 x 1000).
 * Planted Discrepancies (pixel-accurate normalized bboxNorm = [x/1600, y/1000, w/1600, h/1000]):
 *   1. M1 15HP Motor Feeder: drawn "14 AWG Cu" (x=660..910, y=560..815) vs BOM "10 AWG" -> NEC 430.22/310.16 CRITICAL
 *   2. VFD-01 Thermal Clearance: dimension "38 mm" (x=240..490, y=310..560) vs IEC-61439-4.2 75 mm -> CRITICAL
 *   3. SPD-1..4 Surge Arresters: 4 units drawn (x=1010..1460, y=135..390) vs BOM qty=2 -> WARNING ($370 delta)
 *   4. Ground Bus 6 AWG: compliant (x=140..500, y=735..880) -> VERIFIED
 */
const ELECTRICAL_PANEL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">
  <defs>
    <pattern id="grid-sm" width="25" height="25" patternUnits="userSpaceOnUse">
      <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#1e293b" stroke-width="0.6"/>
    </pattern>
    <pattern id="grid-lg" width="100" height="100" patternUnits="userSpaceOnUse">
      <rect width="100" height="100" fill="url(#grid-sm)"/>
      <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#334155" stroke-width="1"/>
    </pattern>
    <marker id="arr-red" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M0,1 L8,4 L0,7 z" fill="#f43f5e"/>
    </marker>
    <marker id="arr-cyan" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M0,1 L8,4 L0,7 z" fill="#38bdf8"/>
    </marker>
  </defs>

  <!-- CAD Sheet Background -->
  <rect width="1600" height="1000" fill="#0b1220"/>
  <rect x="20" y="20" width="1560" height="960" fill="url(#grid-lg)" stroke="#475569" stroke-width="2"/>
  <rect x="30" y="30" width="1540" height="940" fill="none" stroke="#38bdf8" stroke-width="1" stroke-opacity="0.45"/>

  <!-- Zone Headers -->
  <g font-family="monospace" font-size="13" fill="#64748b">
    <text x="160" y="52">A</text><text x="480" y="52">B</text><text x="800" y="52">C</text>
    <text x="1120" y="52">D</text><text x="1420" y="52">E</text>
    <text x="40" y="240">1</text><text x="40" y="520">2</text><text x="40" y="800">3</text>
  </g>

  <!-- Title Header Strip -->
  <text x="64" y="86" font-family="monospace" font-size="22" font-weight="bold" fill="#e2e8f0">DWG E-402 · 480V 3-PHASE MOTOR CONTROL PANEL (SINGLE-LINE &amp; LAYOUT)</text>
  <text x="64" y="109" font-family="monospace" font-size="13" fill="#38bdf8">MAIN FEED: 480VAC / 3Φ / 60Hz · 100A RATED · NEC 2023 / IEC-61439-4.2 · SCALE 1:5</text>

  <!-- Main 100A Busbar -->
  <rect x="90" y="175" width="880" height="58" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
  <line x1="120" y1="192" x2="940" y2="192" stroke="#f59e0b" stroke-width="5"/>
  <line x1="120" y1="205" x2="940" y2="205" stroke="#38bdf8" stroke-width="5"/>
  <line x1="120" y1="218" x2="940" y2="218" stroke="#e2e8f0" stroke-width="5"/>
  <text x="120" y="164" font-family="monospace" font-size="14" font-weight="bold" fill="#f8fafc">MAIN BUSBAR — 100A CU L1 / L2 / L3 · 480V 3Φ (25 kA SCCR)</text>

  <!-- Enclosure Wall Left -->
  <rect x="85" y="290" width="22" height="390" fill="#1e293b" stroke="#64748b" stroke-width="2"/>
  <text x="96" y="490" font-family="monospace" font-size="11" fill="#94a3b8" text-anchor="middle" transform="rotate(-90 96 490)">ENCLOSURE LEFT WALL</text>

  <!-- VFD-01 Cabinet & 38mm Clearance Callout (Box: 240,310,250,250 -> check exact region) -->
  <line x1="280" y1="220" x2="280" y2="338" stroke="#38bdf8" stroke-width="3"/>
  <rect x="275" y="255" width="54" height="34" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
  <text x="302" y="276" font-family="monospace" font-size="11" fill="#e2e8f0" text-anchor="middle">CB-101</text>

  <rect x="260" y="338" width="205" height="205" rx="6" fill="#111827" stroke="#94a3b8" stroke-width="2.5"/>
  <rect x="280" y="362" width="165" height="52" rx="4" fill="#0b1220" stroke="#38bdf8" stroke-width="1.2"/>
  <text x="362" y="394" font-family="monospace" font-size="17" font-weight="bold" fill="#76b900" text-anchor="middle">VFD-01</text>
  <text x="362" y="438" font-family="monospace" font-size="13" fill="#e2e8f0" text-anchor="middle">15 HP VARIABLE</text>
  <text x="362" y="458" font-family="monospace" font-size="13" fill="#e2e8f0" text-anchor="middle">FREQ. DRIVE</text>
  <text x="362" y="486" font-family="monospace" font-size="11" fill="#94a3b8" text-anchor="middle">120W HEAT DISS.</text>
  <text x="362" y="512" font-family="monospace" font-size="11" fill="#94a3b8" text-anchor="middle">PN: ATV320-15HP</text>

  <!-- Adjacent DIN Rail Wall at x=503 -> gap is 38mm scaled visually -->
  <line x1="107" y1="425" x2="255" y2="425" stroke="#94a3b8" stroke-dasharray="4 4" stroke-width="1"/>
  <rect x="466" y="338" width="14" height="205" fill="#334155" stroke="#64748b"/>
  <!-- Red dimension callout for 38 mm airflow gap -->
  <rect x="130" y="360" width="118" height="44" rx="4" fill="#2a0f18" stroke="#f43f5e" stroke-width="1.5"/>
  <text x="189" y="379" font-family="monospace" font-size="13" font-weight="bold" fill="#fda4af" text-anchor="middle">CLEARANCE</text>
  <text x="189" y="397" font-family="monospace" font-size="15" font-weight="bold" fill="#f43f5e" text-anchor="middle">38 mm</text>
  <line x1="112" y1="414" x2="255" y2="414" stroke="#f43f5e" stroke-width="2" marker-end="url(#arr-red)"/>
  <text x="184" y="438" font-family="monospace" font-size="10" fill="#fda4af" text-anchor="middle">MIN REQ: 75 mm</text>
  <text x="184" y="453" font-family="monospace" font-size="10" fill="#fda4af" text-anchor="middle">(IEC-61439-4.2)</text>

  <!-- CB-102 Branch -->
  <line x1="560" y1="220" x2="560" y2="338" stroke="#38bdf8" stroke-width="3"/>
  <rect x="530" y="255" width="60" height="34" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
  <text x="560" y="276" font-family="monospace" font-size="11" fill="#e2e8f0" text-anchor="middle">CB-102</text>
  <rect x="515" y="338" width="110" height="110" rx="5" fill="#111827" stroke="#64748b" stroke-width="2"/>
  <text x="570" y="375" font-family="monospace" font-size="13" font-weight="bold" fill="#e2e8f0" text-anchor="middle">PSU-24V</text>
  <text x="570" y="398" font-family="monospace" font-size="11" fill="#94a3b8" text-anchor="middle">480V/24VDC</text>
  <text x="570" y="418" font-family="monospace" font-size="11" fill="#76b900" text-anchor="middle">10A · 12 AWG</text>

  <!-- CB-103 Feeder to M1 15HP Motor (CRITICAL WIRE GAUGE VIOLATION) -->
  <line x1="780" y1="220" x2="780" y2="575" stroke="#f43f5e" stroke-width="4" stroke-dasharray="10 4"/>
  <rect x="748" y="255" width="64" height="34" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
  <text x="780" y="276" font-family="monospace" font-size="11" fill="#e2e8f0" text-anchor="middle">CB-103</text>
  <rect x="735" y="338" width="90" height="72" rx="4" fill="#111827" stroke="#64748b" stroke-width="2"/>
  <text x="780" y="368" font-family="monospace" font-size="12" font-weight="bold" fill="#e2e8f0" text-anchor="middle">KM-103</text>
  <text x="780" y="390" font-family="monospace" font-size="11" fill="#94a3b8" text-anchor="middle">3P CONTACTOR</text>

  <!-- Wire Callout Label on Feeder -->
  <rect x="658" y="468" width="244" height="62" rx="5" fill="#2a0f18" stroke="#f43f5e" stroke-width="2"/>
  <text x="780" y="492" font-family="monospace" font-size="14" font-weight="bold" fill="#fda4af" text-anchor="middle">FEEDER: 14 AWG CU 75°C</text>
  <text x="780" y="514" font-family="monospace" font-size="11" fill="#fecdd3" text-anchor="middle">AMPACITY: 20A (BOM SAYS 10 AWG)</text>

  <!-- Motor M1 Symbol -->
  <circle cx="780" cy="665" r="78" fill="#111827" stroke="#f43f5e" stroke-width="3"/>
  <circle cx="780" cy="665" r="64" fill="none" stroke="#475569" stroke-width="1.2" stroke-dasharray="6 4"/>
  <text x="780" y="655" font-family="monospace" font-size="28" font-weight="bold" fill="#f8fafc" text-anchor="middle">M1</text>
  <text x="780" y="685" font-family="monospace" font-size="14" font-weight="bold" fill="#fda4af" text-anchor="middle">15 HP · 480V 3Φ</text>
  <text x="780" y="707" font-family="monospace" font-size="11" fill="#cbd5e1" text-anchor="middle">FLA = 21.0 A (NEC 430.250)</text>

  <!-- Ground Busbar 6 AWG (VERIFIED) -->
  <rect x="145" y="752" width="350" height="106" rx="5" fill="#0d2018" stroke="#22c55e" stroke-width="2"/>
  <rect x="168" y="778" width="304" height="16" rx="2" fill="#22c55e" fill-opacity="0.85"/>
  <circle cx="195" cy="786" r="4" fill="#0b1220"/><circle cx="245" cy="786" r="4" fill="#0b1220"/>
  <circle cx="295" cy="786" r="4" fill="#0b1220"/><circle cx="345" cy="786" r="4" fill="#0b1220"/>
  <circle cx="395" cy="786" r="4" fill="#0b1220"/><circle cx="445" cy="786" r="4" fill="#0b1220"/>
  <text x="320" y="818" font-family="monospace" font-size="14" font-weight="bold" fill="#86efac" text-anchor="middle">PE GROUND BUSBAR — 6 AWG CU</text>
  <text x="320" y="840" font-family="monospace" font-size="11" fill="#bbf7d0" text-anchor="middle">RATED 65A · BONDED TO ENCLOSURE (NEC 250.122)</text>

  <!-- Surge Protective Devices Zone: 4 DRAWN vs 2 IN BOM (WARNING) -->
  <rect x="1020" y="148" width="445" height="232" rx="6" fill="#17141f" stroke="#f59e0b" stroke-width="2" stroke-dasharray="7 5"/>
  <text x="1040" y="176" font-family="monospace" font-size="14" font-weight="bold" fill="#fcd34d">SURGE PROTECTION BANK (4 UNITS DRAWN)</text>
  <line x1="970" y1="205" x2="1045" y2="205" stroke="#38bdf8" stroke-width="2.5"/>
  <!-- SPD-1 -->
  <rect x="1048" y="198" width="84" height="128" rx="4" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
  <text x="1090" y="236" font-family="monospace" font-size="14" font-weight="bold" fill="#fcd34d" text-anchor="middle">SPD-1</text>
  <text x="1090" y="260" font-family="monospace" font-size="11" fill="#cbd5e1" text-anchor="middle">TYPE 2</text>
  <text x="1090" y="280" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="middle">480V 40kA</text>
  <circle cx="1090" cy="306" r="6" fill="#22c55e"/>
  <!-- SPD-2 -->
  <rect x="1150" y="198" width="84" height="128" rx="4" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
  <text x="1192" y="236" font-family="monospace" font-size="14" font-weight="bold" fill="#fcd34d" text-anchor="middle">SPD-2</text>
  <text x="1192" y="260" font-family="monospace" font-size="11" fill="#cbd5e1" text-anchor="middle">TYPE 2</text>
  <text x="1192" y="280" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="middle">480V 40kA</text>
  <circle cx="1192" cy="306" r="6" fill="#22c55e"/>
  <!-- SPD-3 -->
  <rect x="1252" y="198" width="84" height="128" rx="4" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
  <text x="1294" y="236" font-family="monospace" font-size="14" font-weight="bold" fill="#fcd34d" text-anchor="middle">SPD-3</text>
  <text x="1294" y="260" font-family="monospace" font-size="11" fill="#cbd5e1" text-anchor="middle">TYPE 2</text>
  <text x="1294" y="280" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="middle">480V 40kA</text>
  <circle cx="1294" cy="306" r="6" fill="#f59e0b"/>
  <!-- SPD-4 -->
  <rect x="1354" y="198" width="84" height="128" rx="4" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
  <text x="1396" y="236" font-family="monospace" font-size="14" font-weight="bold" fill="#fcd34d" text-anchor="middle">SPD-4</text>
  <text x="1396" y="260" font-family="monospace" font-size="11" fill="#cbd5e1" text-anchor="middle">TYPE 2</text>
  <text x="1396" y="280" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="middle">480V 40kA</text>
  <circle cx="1396" cy="306" r="6" fill="#f59e0b"/>
  <text x="1242" y="358" font-family="monospace" font-size="12" fill="#fde68a" text-anchor="middle">PN: SPD-T2-480-40KA · CHECK BOM QTY ALLOCATION</text>

  <!-- Auxiliary Control Notes Block -->
  <rect x="1020" y="430" width="490" height="235" rx="4" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="1040" y="458" font-family="monospace" font-size="14" font-weight="bold" fill="#38bdf8">GENERAL ENGINEERING NOTES</text>
  <g font-family="monospace" font-size="12" fill="#cbd5e1">
    <text x="1040" y="486">1. ALL POWER CONDUCTORS COPPER, 75°C MIN (NEC 310.16).</text>
    <text x="1040" y="510">2. MOTOR BRANCH CONDUCTORS ≥ 125% FLC (NEC 430.22).</text>
    <text x="1040" y="534">3. VFD SIDE AIRFLOW CLEARANCE ≥ 75 mm (IEC-61439-4.2).</text>
    <text x="1040" y="558">4. PROTECTIVE EARTH BUS RATED FOR 100A OCPD (8 AWG MIN).</text>
    <text x="1040" y="582">5. SURGE PROTECTION MUST MATCH BOM REV C EXACTLY.</text>
    <text x="1040" y="618" fill="#94a3b8">INSPECTION TAG: #PANEL-E402-PLANT-NORTH</text>
    <text x="1040" y="640" fill="#94a3b8">ENCLOSURE: NEMA 12 · 1200×800×400 mm</text>
  </g>

  <!-- CAD Title Block -->
  <rect x="1020" y="750" width="530" height="198" fill="#0b1220" stroke="#475569" stroke-width="2"/>
  <line x1="1020" y1="808" x2="1550" y2="808" stroke="#475569" stroke-width="1.5"/>
  <line x1="1020" y1="868" x2="1550" y2="868" stroke="#475569" stroke-width="1.5"/>
  <line x1="1285" y1="808" x2="1285" y2="948" stroke="#475569" stroke-width="1.5"/>
  <text x="1038" y="786" font-family="monospace" font-size="18" font-weight="bold" fill="#76b900">BLUEPRINTAUDITOR CAD SAMPLE</text>
  <text x="1038" y="834" font-family="monospace" font-size="11" fill="#64748b">DRAWING NUMBER</text>
  <text x="1038" y="856" font-family="monospace" font-size="17" font-weight="bold" fill="#f8fafc">E-402 REV C</text>
  <text x="1303" y="834" font-family="monospace" font-size="11" fill="#64748b">VOLTAGE / STANDARD</text>
  <text x="1303" y="856" font-family="monospace" font-size="16" fill="#38bdf8">480V 3Φ · NEC 2023</text>
  <text x="1038" y="894" font-family="monospace" font-size="11" fill="#64748b">DISCIPLINE</text>
  <text x="1038" y="920" font-family="monospace" font-size="14" fill="#e2e8f0">INDUSTRIAL ELECTRICAL</text>
  <text x="1303" y="894" font-family="monospace" font-size="11" fill="#64748b">SHEET</text>
  <text x="1303" y="920" font-family="monospace" font-size="14" fill="#e2e8f0">1 OF 1 · RELEASE CHECK</text>
</svg>`;

export const electricalPanelBlueprint: BlueprintCase = {
  id: "e-402-motor-panel",
  code: "E-402 Rev C",
  title: "480V 3-Phase Industrial Motor Control Panel",
  discipline: "Electrical",
  revision: "Rev C",
  description:
    "Single-line & panel layout featuring a 100A main busbar, 15HP VFD enclosure, 15HP motor feeder branch, surge protection bank, and grounding busbar.",
  svgContent: ELECTRICAL_PANEL_SVG,
  width: 1600,
  height: 1000,
  bomCsv: [
    "line_id,part_number,description,spec_rating,drawing_callout,qty,unit_cost_usd",
    "BOM-01,BUS-100A-CU,Main Copper Busbar L1/L2/L3,100A 480V 3-Phase,MAIN BUSBAR,1,240.00",
    "BOM-02,CB-3P-480V,3-Pole Molded Case Breaker,30A-40A 25kA,CB-101..103,3,94.00",
    "BOM-03,ATV320-15HP,Variable Frequency Drive,15HP 480V 120W Diss.,VFD-01,1,1280.00",
    "BOM-04,WIR-10AWG-THHN,Motor Feeder Copper Conductor,10 AWG Cu 75°C (35A),M1 FEEDER,1,68.50",
    "BOM-05,MTR-15HP-480,3-Phase Induction Motor,15HP 480V 21A FLA,M1,1,1650.00",
    "BOM-06,SPD-T2-480-40KA,Type 2 Surge Protective Device,480V 40kA,SPD-1..4,2,185.00",
    "BOM-07,GND-6AWG-CU,Protective Earth Ground Busbar,6 AWG Cu (65A),PE GROUND BUS,1,42.00",
  ].join("\n"),
  bomItems: [
    {
      lineId: "BOM-01",
      partNumber: "BUS-100A-CU",
      description: "Main Copper Busbar L1/L2/L3",
      specRating: "100A 480V 3-Phase",
      drawingCallout: "MAIN BUSBAR",
      qty: 1,
      unitCostUsd: 240,
      bboxNorm: [0.056, 0.175, 0.55, 0.058],
    },
    {
      lineId: "BOM-02",
      partNumber: "CB-3P-480V",
      description: "3-Pole Molded Case Breaker",
      specRating: "30A-40A 25kA",
      drawingCallout: "CB-101..103",
      qty: 3,
      unitCostUsd: 94,
      bboxNorm: [0.172, 0.255, 0.34, 0.036],
    },
    {
      lineId: "BOM-03",
      partNumber: "ATV320-15HP",
      description: "Variable Frequency Drive",
      specRating: "15HP 480V 120W Diss.",
      drawingCallout: "VFD-01",
      qty: 1,
      unitCostUsd: 1280,
      bboxNorm: [0.075, 0.33, 0.24, 0.22],
    },
    {
      lineId: "BOM-04",
      partNumber: "WIR-10AWG-THHN",
      description: "Motor Feeder Copper Conductor",
      specRating: "10 AWG Cu 75°C (35A)",
      drawingCallout: "M1 FEEDER",
      qty: 1,
      unitCostUsd: 68.5,
      bboxNorm: [0.405, 0.455, 0.165, 0.305],
    },
    {
      lineId: "BOM-05",
      partNumber: "MTR-15HP-480",
      description: "3-Phase Induction Motor",
      specRating: "15HP 480V 21A FLA",
      drawingCallout: "M1",
      qty: 1,
      unitCostUsd: 1650,
      bboxNorm: [0.435, 0.585, 0.105, 0.162],
    },
    {
      lineId: "BOM-06",
      partNumber: "SPD-T2-480-40KA",
      description: "Type 2 Surge Protective Device",
      specRating: "480V 40kA",
      drawingCallout: "SPD-1..4",
      qty: 2,
      unitCostUsd: 185,
      bboxNorm: [0.638, 0.148, 0.278, 0.232],
    },
    {
      lineId: "BOM-07",
      partNumber: "GND-6AWG-CU",
      description: "Protective Earth Ground Busbar",
      specRating: "6 AWG Cu (65A)",
      drawingCallout: "PE GROUND BUS",
      qty: 1,
      unitCostUsd: 42,
      bboxNorm: [0.09, 0.752, 0.22, 0.106],
    },
  ],
  specMarkdown: `### Regulatory Standards — E-402 Industrial Panel
- **NEC 430.22 & Table 430.250:** Single motor branch circuit conductors must have an ampacity of not less than 125% of motor full-load current (15 HP @ 480V 3-phase = 21.0 A FLA → ≥ 26.25 A minimum).
- **NEC Table 310.16 (75°C Cu):** 14 AWG = 20 A, 12 AWG = 25 A, 10 AWG = 35 A, 6 AWG = 65 A.
- **IEC 61439-4.2 (Thermal Airflow):** High-dissipation VFD enclosures (> 100 W) require ≥ 75 mm lateral airflow clearance from adjacent cabinet walls.
- **NEC 250.122:** Equipment grounding conductor for 100 A overcurrent protection must be ≥ 8 AWG copper (6 AWG exceeds requirement).
- **PROC-BOM-01:** Physical component quantities on schematic must reconcile 1:1 with BOM Rev C line quantities before panel release.`,
  specClauses: [
    {
      id: "NEC-430.22",
      standard: "NEC 2023",
      title: "Motor Branch Conductor Sizing",
      requirement: "Conductors supplying a single motor shall have ampacity ≥ 125% of NEC Table 430.250 FLC (26.25 A min for 15 HP @ 480V).",
    },
    {
      id: "IEC-61439-4.2",
      standard: "IEC 61439",
      title: "VFD Side Airflow Clearance",
      requirement: "Maintain ≥ 75 mm lateral thermal clearance beside VFD modules dissipating > 100 W.",
    },
    {
      id: "NEC-250.122",
      standard: "NEC 2023",
      title: "Equipment Grounding Busbar",
      requirement: "100 A main OCPD requires ≥ 8 AWG copper protective earth conductor (6 AWG approved).",
    },
    {
      id: "PROC-BOM-01",
      standard: "Internal QA",
      title: "BOM Quantity Reconciliation",
      requirement: "All Surge Protective Devices (SPDs) depicted must match BOM quantities 1:1 prior to fabrication release.",
    },
  ],
  expectedFindingCount: 4,
};
