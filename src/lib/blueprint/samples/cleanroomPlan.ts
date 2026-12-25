import type { BlueprintCase } from "@/lib/types";

/**
 * A-108 Rev D — Cleanroom Bioreactor Mezzanine Plan (1600 x 1000).
 * Planted Discrepancies (pixel-accurate normalized bboxNorm = [x/1600, y/1000, w/1600, h/1000]):
 *   1. Skid-B2 Floor Load: 3,400 kg on 2.4m x 2.2m = 6.31 kN/m² vs 4.8 kN/m² slab -> CRITICAL
 *   2. Emergency Exit Corridor: 880 mm vs IBC-1005.1 1,118 mm -> CRITICAL
 *   3. Airlock Door Swing colliding with Eyewash EW-01 (0 mm clearance vs ANSI Z358.1 915 mm) -> CRITICAL
 *   4. Fire Extinguisher FE-01 travel spacing 18.2m <= 22.8m NFPA 10 -> VERIFIED
 */
const CLEANROOM_PLAN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">
  <defs>
    <pattern id="arch-grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" stroke-width="0.6"/>
    </pattern>
    <pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="12" stroke="#f43f5e" stroke-width="2" stroke-opacity="0.35"/>
    </pattern>
  </defs>

  <rect width="1600" height="1000" fill="#09111e"/>
  <rect x="20" y="20" width="1560" height="960" fill="url(#arch-grid)" stroke="#475569" stroke-width="2"/>
  <rect x="30" y="30" width="1540" height="940" fill="none" stroke="#38bdf8" stroke-width="1" stroke-opacity="0.4"/>

  <!-- Structural Grid Bubbles -->
  <g stroke="#334155" stroke-dasharray="8 8" stroke-width="1">
    <line x1="160" y1="120" x2="160" y2="920"/>
    <line x1="600" y1="120" x2="600" y2="920"/>
    <line x1="1040" y1="120" x2="1040" y2="920"/>
  </g>
  <g font-family="monospace" font-size="13" fill="#94a3b8" text-anchor="middle">
    <circle cx="160" cy="116" r="14" fill="#0f172a" stroke="#64748b"/><text x="160" y="121">A1</text>
    <circle cx="600" cy="116" r="14" fill="#0f172a" stroke="#64748b"/><text x="600" y="121">B1</text>
    <circle cx="1040" cy="116" r="14" fill="#0f172a" stroke="#64748b"/><text x="1040" y="121">C1</text>
  </g>

  <!-- Title Header -->
  <text x="200" y="76" font-family="monospace" font-size="22" font-weight="bold" fill="#e2e8f0">PLAN A-108 · ISO-7 CLEANROOM BIOREACTOR MEZZANINE</text>
  <text x="200" y="99" font-family="monospace" font-size="13" fill="#38bdf8">SLAB RATING: 4.8 kN/m² · IBC-1005.1 EGRESS · ANSI Z358.1 SAFETY · REV D</text>

  <!-- Main Cleanroom Outer Walls -->
  <rect x="110" y="160" width="980" height="720" fill="#0c1729" stroke="#cbd5e1" stroke-width="8"/>
  <text x="145" y="198" font-family="monospace" font-size="16" font-weight="bold" fill="#38bdf8">CLEANROOM ZONE A · ISO-7 (+15 Pa)</text>

  <!-- Bioreactor Skid-B2 (STRUCTURAL OVERLOAD) -->
  <rect x="180" y="250" width="380" height="295" rx="8" fill="url(#hatch)" stroke="#f43f5e" stroke-width="3"/>
  <rect x="215" y="285" width="310" height="225" rx="6" fill="#181222" stroke="#f43f5e" stroke-width="2"/>
  <circle cx="295" cy="395" r="46" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/>
  <circle cx="440" cy="395" r="46" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/>
  <text x="370" y="324" font-family="monospace" font-size="18" font-weight="bold" fill="#fda4af" text-anchor="middle">SKID-B2 · BIOREACTOR</text>
  <text x="370" y="468" font-family="monospace" font-size="14" font-weight="bold" fill="#f43f5e" text-anchor="middle">OPERATING MASS: 3,400 kg</text>
  <text x="370" y="492" font-family="monospace" font-size="12" fill="#fecdd3" text-anchor="middle">FOOTPRINT: 2.4 m × 2.2 m (5.28 m²)</text>
  <text x="370" y="532" font-family="monospace" font-size="11" fill="#fda4af" text-anchor="middle">MEZZANINE SLAB LIMIT: 4.8 kN/m²</text>

  <!-- Airlock Partition Wall & Outward Door Swing Colliding with Eyewash EW-01 -->
  <rect x="650" y="160" width="16" height="420" fill="#cbd5e1"/>
  <rect x="650" y="564" width="440" height="16" fill="#cbd5e1"/>
  <text x="865" y="202" font-family="monospace" font-size="15" font-weight="bold" fill="#e2e8f0" text-anchor="middle">GOWNING AIRLOCK</text>

  <!-- Door Opening & Red Outward Swing Arc into Eyewash EW-01 -->
  <rect x="650" y="320" width="16" height="120" fill="#09111e"/>
  <line x1="666" y1="320" x2="786" y2="320" stroke="#f43f5e" stroke-width="5"/>
  <path d="M 786 320 A 120 120 0 0 1 666 440" fill="#f43f5e" fill-opacity="0.16" stroke="#f43f5e" stroke-width="2.5" stroke-dasharray="6 4"/>
  <!-- Eyewash EW-01 INSIDE the door swing arc -->
  <circle cx="748" cy="368" r="24" fill="#0f172a" stroke="#f59e0b" stroke-width="3"/>
  <text x="748" y="373" font-family="monospace" font-size="11" font-weight="bold" fill="#fcd34d" text-anchor="middle">EW-01</text>
  <text x="815" y="458" font-family="monospace" font-size="12" font-weight="bold" fill="#fda4af" text-anchor="middle">DOOR SWING COLLISION</text>
  <text x="815" y="476" font-family="monospace" font-size="11" fill="#fecdd3" text-anchor="middle">CLEARANCE: 0 mm (REQ 915 mm)</text>

  <!-- Emergency Exit Corridor (IBC-1005.1 NARROW CORRIDOR VIOLATION) -->
  <rect x="650" y="695" width="440" height="185" fill="#171019" stroke="#f43f5e" stroke-width="2"/>
  <line x1="665" y1="740" x2="1075" y2="740" stroke="#cbd5e1" stroke-width="4"/>
  <line x1="665" y1="818" x2="1075" y2="818" stroke="#cbd5e1" stroke-width="4"/>
  <!-- Red width arrows -->
  <line x1="870" y1="744" x2="870" y2="814" stroke="#f43f5e" stroke-width="3"/>
  <text x="870" y="726" font-family="monospace" font-size="13" font-weight="bold" fill="#fda4af" text-anchor="middle">EMERGENCY EXIT CORRIDOR</text>
  <text x="870" y="784" font-family="monospace" font-size="18" font-weight="bold" fill="#f43f5e" text-anchor="middle">880 mm</text>
  <text x="870" y="846" font-family="monospace" font-size="11" fill="#fecdd3" text-anchor="middle">IBC-1005.1 MIN EGRESS: 1,118 mm (44 in)</text>
  <text x="870" y="866" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="middle">EXIT → STAIRWELL B</text>

  <!-- Fire Extinguisher Station (VERIFIED) -->
  <rect x="175" y="655" width="335" height="150" rx="6" fill="#0d2018" stroke="#22c55e" stroke-width="2"/>
  <circle cx="240" cy="730" r="34" fill="#14532d" stroke="#22c55e" stroke-width="2.5"/>
  <text x="240" y="735" font-family="monospace" font-size="14" font-weight="bold" fill="#86efac" text-anchor="middle">FE-01</text>
  <text x="390" y="712" font-family="monospace" font-size="13" font-weight="bold" fill="#86efac" text-anchor="middle">CLASS ABC EXTINGUISHER</text>
  <text x="390" y="736" font-family="monospace" font-size="12" fill="#bbf7d0" text-anchor="middle">MAX TRAVEL: 18.2 m</text>
  <text x="390" y="758" font-family="monospace" font-size="11" fill="#86efac" text-anchor="middle">NFPA 10 LIMIT: ≤ 22.8 m (OK)</text>

  <!-- CAD Notes & Title Block -->
  <rect x="1130" y="160" width="420" height="390" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="1152" y="194" font-family="monospace" font-size="14" font-weight="bold" fill="#38bdf8">SAFETY &amp; STRUCTURAL CRITERIA</text>
  <g font-family="monospace" font-size="12" fill="#cbd5e1">
    <text x="1152" y="226">1. MEZZANINE SLAB LIVE LOAD</text>
    <text x="1172" y="246" fill="#94a3b8">MAX 4.8 kN/m² (ASCE 7-22).</text>
    <text x="1152" y="280">2. EGRESS CORRIDOR WIDTH</text>
    <text x="1172" y="300" fill="#94a3b8">≥ 1,118 mm (IBC-1005.1).</text>
    <text x="1152" y="334">3. EYEWASH ACCESS CLEARANCE</text>
    <text x="1172" y="354" fill="#94a3b8">UNOBSTRUCTED ≥ 915 mm</text>
    <text x="1172" y="372" fill="#94a3b8">OUTSIDE DOOR SWINGS (ANSI).</text>
    <text x="1152" y="406">4. FIRE EXTINGUISHER TRAVEL</text>
    <text x="1172" y="426" fill="#94a3b8">≤ 22.8 m (75 ft) NFPA 10.</text>
    <text x="1152" y="472" fill="#76b900">NOTE: CHECK SKID-B2 LOAD</text>
    <text x="1152" y="492" fill="#76b900">BEFORE RIGGING PERMIT.</text>
  </g>

  <rect x="1130" y="650" width="420" height="230" fill="#09111e" stroke="#475569" stroke-width="2"/>
  <line x1="1130" y1="712" x2="1550" y2="712" stroke="#475569" stroke-width="1.5"/>
  <text x="1152" y="688" font-family="monospace" font-size="16" font-weight="bold" fill="#76b900">BLUEPRINTAUDITOR ARCH</text>
  <text x="1152" y="746" font-family="monospace" font-size="11" fill="#64748b">SHEET CODE</text>
  <text x="1152" y="778" font-family="monospace" font-size="22" font-weight="bold" fill="#f8fafc">A-108 REV D</text>
  <text x="1152" y="818" font-family="monospace" font-size="12" fill="#38bdf8">BIOTECH CLEANROOM MEZZANINE</text>
  <text x="1152" y="844" font-family="monospace" font-size="11" fill="#94a3b8">SCALE 1:50 · UNITS: MM / KG</text>
</svg>`;

export const cleanroomPlanBlueprint: BlueprintCase = {
  id: "a-108-cleanroom-mezzanine",
  code: "A-108 Rev D",
  title: "ISO-7 Cleanroom Bioreactor Mezzanine Plan",
  discipline: "Architectural / Safety",
  revision: "Rev D",
  description:
    "Biotech mezzanine floor plan containing a 3,400 kg bioreactor skid, gowning airlock door swing, eyewash station EW-01, egress corridor, and fire safety coverage.",
  svgContent: CLEANROOM_PLAN_SVG,
  width: 1600,
  height: 1000,
  bomCsv: [
    "line_id,part_number,description,spec_rating,drawing_callout,qty,unit_cost_usd",
    "BOM-01,BIO-SKID-B2,Bioreactor Process Skid,3400 kg 2.4m×2.2m,SKID-B2,1,185000.00",
    "BOM-02,ANSI-EW-01,Plumbed Emergency Eyewash,ANSI Z358.1 915mm clear,EW-01,1,1420.00",
    "BOM-03,DR-AL-1200,Cleanroom Airlock Door,1200mm Outward Swing,AIRLOCK DOOR,1,3200.00",
    "BOM-04,FE-ABC-10LB,Class ABC Fire Extinguisher,NFPA 10 ≤22.8m Travel,FE-01,1,195.00",
  ].join("\n"),
  bomItems: [
    {
      lineId: "BOM-01",
      partNumber: "BIO-SKID-B2",
      description: "Bioreactor Process Skid",
      specRating: "3400 kg 2.4m×2.2m",
      drawingCallout: "SKID-B2",
      qty: 1,
      unitCostUsd: 185000,
      bboxNorm: [0.112, 0.25, 0.238, 0.295],
    },
    {
      lineId: "BOM-02",
      partNumber: "ANSI-EW-01",
      description: "Plumbed Emergency Eyewash",
      specRating: "ANSI Z358.1 915mm clear",
      drawingCallout: "EW-01",
      qty: 1,
      unitCostUsd: 1420,
      bboxNorm: [0.408, 0.308, 0.165, 0.185],
    },
    {
      lineId: "BOM-03",
      partNumber: "DR-AL-1200",
      description: "Cleanroom Airlock Door",
      specRating: "1200mm Outward Swing",
      drawingCallout: "AIRLOCK DOOR",
      qty: 1,
      unitCostUsd: 3200,
      bboxNorm: [0.406, 0.315, 0.095, 0.135],
    },
    {
      lineId: "BOM-04",
      partNumber: "FE-ABC-10LB",
      description: "Class ABC Fire Extinguisher",
      specRating: "NFPA 10 ≤22.8m Travel",
      drawingCallout: "FE-01",
      qty: 1,
      unitCostUsd: 195,
      bboxNorm: [0.109, 0.655, 0.21, 0.15],
    },
  ],
  specMarkdown: `### Regulatory Standards — A-108 Mezzanine Plan
- **ASCE 7-22 Slab Load:** Mezzanine live load capacity is capped at **4.8 kN/m²**. Equipment pressure = \`(mass × 9.80665 / 1000) / (L × W)\`.
- **IBC-1005.1 Egress Width:** Corridors serving > 50 occupants or process zones require ≥ **1,118 mm** (44 in) unobstructed width.
- **ANSI Z358.1 Safety Eyewash:** Plumbed eyewash stations must remain unobstructed outside door swing arcs with ≥ **915 mm** clear path.
- **NFPA 10 Fire Extinguishers:** Class ABC extinguisher maximum travel distance ≤ **22.8 m** (75 ft).`,
  specClauses: [
    {
      id: "ASCE-7-SLAB",
      standard: "ASCE 7-22",
      title: "Mezzanine Distributed Slab Load",
      requirement: "Equipment footprints must exert ≤ 4.8 kN/m² unless engineered steel load spreaders are specified.",
    },
    {
      id: "IBC-1005.1",
      standard: "IBC 2024",
      title: "Emergency Egress Corridor Width",
      requirement: "Exit access corridor must provide ≥ 1,118 mm (44 in) minimum clear width.",
    },
    {
      id: "ANSI-Z358.1",
      standard: "ANSI/ISEA",
      title: "Eyewash Clear Access Path",
      requirement: "Minimum 915 mm unobstructed path; no door swing arc may intersect the eyewash station.",
    },
    {
      id: "NFPA-10",
      standard: "NFPA 10",
      title: "Extinguisher Travel Distance",
      requirement: "Maximum travel distance to nearest Class ABC extinguisher ≤ 22.8 m (75 ft).",
    },
  ],
  expectedFindingCount: 4,
};
