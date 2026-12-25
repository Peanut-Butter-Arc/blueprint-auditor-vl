import type { ChatCompletionTool } from "openai/resources/chat/completions";
import type { ToolResultPayload } from "@/lib/types";

/**
 * NEC Table 310.16 — Allowable ampacities of insulated copper conductors
 * rated up to 2000V, 75°C column (not more than three current-carrying conductors).
 */
const NEC_310_16_CU_75C: Record<string, number> = {
  "18": 14,
  "16": 18,
  "14": 20,
  "12": 25,
  "10": 35,
  "8": 50,
  "6": 65,
  "4": 85,
  "3": 100,
  "2": 115,
  "1": 130,
  "1/0": 150,
  "2/0": 175,
  "3/0": 200,
  "4/0": 230,
};

/**
 * NEC Table 430.250 — Full-load current (FLC) in amperes for 3-phase induction motors.
 */
const NEC_430_250_3PH_460V: Record<number, number> = {
  1: 2.1,
  1.5: 3.0,
  2: 3.4,
  3: 4.8,
  5: 7.6,
  7.5: 11.0,
  10: 14.0,
  15: 21.0,
  20: 27.0,
  25: 34.0,
  30: 40.0,
  40: 52.0,
  50: 65.0,
  60: 77.0,
  75: 96.0,
  100: 124.0,
};

const NEC_430_250_3PH_230V: Record<number, number> = {
  1: 4.2,
  1.5: 6.0,
  2: 6.8,
  3: 9.6,
  5: 15.2,
  7.5: 22.0,
  10: 28.0,
  15: 42.0,
  20: 54.0,
  25: 68.0,
  30: 80.0,
  40: 104.0,
  50: 130.0,
};

function normalizeAwg(input: string): string {
  return String(input)
    .toUpperCase()
    .replace(/AWG/g, "")
    .replace(/#/g, "")
    .trim();
}

function round(val: number, decimals = 2): number {
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

export function verifyElectricalLoad(args: {
  circuitLabel: string;
  motorHp?: number;
  loadCurrentA?: number;
  voltageV: number;
  phases?: number;
  wireAwg: string;
  efficiency?: number;
  powerFactor?: number;
  continuousFactor?: number;
}): ToolResultPayload {
  const phases = args.phases ?? 3;
  const continuousFactor = args.continuousFactor ?? 1.25;
  const awgKey = normalizeAwg(args.wireAwg);
  const wireAmpacity = NEC_310_16_CU_75C[awgKey];

  if (wireAmpacity === undefined) {
    return {
      passed: false,
      metric: `Unknown gauge: ${args.wireAwg}`,
      limit: "Valid NEC 310.16 Cu AWG (18 to 4/0)",
      marginPercent: -100,
      formula: "NEC Table 310.16 (75°C Cu)",
      explanation: `Conductor gauge "${args.wireAwg}" is not recognized in the NEC 310.16 copper table.`,
      raw: { circuitLabel: args.circuitLabel, wireAwg: args.wireAwg },
    };
  }

  let fla = args.loadCurrentA ?? 0;
  let flaSource = "Direct load current input";

  if (!fla && args.motorHp && args.motorHp > 0) {
    if (phases === 3 && args.voltageV >= 440 && args.voltageV <= 480 && NEC_430_250_3PH_460V[args.motorHp]) {
      fla = NEC_430_250_3PH_460V[args.motorHp];
      flaSource = `NEC Table 430.250 (${args.motorHp} HP @ 460V/480V 3-phase)`;
    } else if (phases === 3 && args.voltageV >= 208 && args.voltageV <= 240 && NEC_430_250_3PH_230V[args.motorHp]) {
      fla = NEC_430_250_3PH_230V[args.motorHp];
      flaSource = `NEC Table 430.250 (${args.motorHp} HP @ 230V/240V 3-phase)`;
    } else {
      const eff = args.efficiency ?? 0.9;
      const pf = args.powerFactor ?? 0.85;
      const denom = phases === 3 ? Math.sqrt(3) * args.voltageV * eff * pf : args.voltageV * eff * pf;
      fla = (args.motorHp * 745.7) / denom;
      flaSource = `Calculated (${phases}-ph, eff=${eff}, pf=${pf})`;
    }
  }

  const requiredAmpacity = fla * continuousFactor;
  const marginPct = requiredAmpacity > 0 ? ((wireAmpacity - requiredAmpacity) / requiredAmpacity) * 100 : 100;
  const passed = wireAmpacity >= requiredAmpacity;

  const recommendedAwg =
    Object.entries(NEC_310_16_CU_75C)
      .sort(([, a], [, b]) => a - b)
      .find(([, amp]) => amp >= requiredAmpacity)?.[0] ?? "4/0";

  return {
    passed,
    metric: `${wireAmpacity} A (${awgKey} AWG Cu 75°C)`,
    limit: `${round(requiredAmpacity, 2)} A min (${round(fla, 2)} A × ${continuousFactor})`,
    marginPercent: round(marginPct, 1),
    formula:
      args.motorHp && !args.loadCurrentA
        ? `I_min = ${continuousFactor} × FLA; I_3ph = (HP × 745.7) / (√3 × V × η × cosφ)`
        : `I_min = ${continuousFactor} × I_load`,
    explanation: passed
      ? `${args.circuitLabel}: ${awgKey} AWG copper (${wireAmpacity} A) meets ${round(requiredAmpacity, 2)} A minimum per NEC 430.22/310.16 (${flaSource}) with +${round(marginPct, 1)}% margin.`
      : `${args.circuitLabel}: VIOLATION — ${awgKey} AWG copper (${wireAmpacity} A) is undersized for ${round(requiredAmpacity, 2)} A minimum conductor ampacity (${flaSource}). Deficit: ${round(requiredAmpacity - wireAmpacity, 2)} A. Minimum compliant conductor: ${recommendedAwg} AWG Cu.`,
    raw: {
      circuitLabel: args.circuitLabel,
      flaA: round(fla, 2),
      requiredAmpacityA: round(requiredAmpacity, 2),
      wireAmpacityA: wireAmpacity,
      wireAwg: awgKey,
      recommendedAwg,
      voltageV: args.voltageV,
    },
  };
}

export function verifyPcbTraceAmpacity(args: {
  netName: string;
  currentA: number;
  traceWidthMil: number;
  copperOz?: number;
  tempRiseC?: number;
  layerType?: "external" | "internal";
}): ToolResultPayload {
  const copperOz = args.copperOz ?? 1.0;
  const tempRiseC = args.tempRiseC ?? 10.0;
  const layerType = args.layerType ?? "external";
  const k = layerType === "internal" ? 0.024 : 0.048;
  const thicknessMil = copperOz * 1.378;
  const actualAreaSqMil = args.traceWidthMil * thicknessMil;

  // IPC-2221: I = k * (dT^0.44) * (A^0.725)
  const dtFactor = tempRiseC ** 0.44;
  const maxSafeCurrentA = k * dtFactor * actualAreaSqMil ** 0.725;
  const requiredAreaSqMil = (args.currentA / (k * dtFactor)) ** (1 / 0.725);
  const minWidthMil = requiredAreaSqMil / thicknessMil;

  const passed = args.traceWidthMil >= minWidthMil;
  const marginPct = ((args.traceWidthMil - minWidthMil) / minWidthMil) * 100;
  const overloadRatio = maxSafeCurrentA > 0 ? args.currentA / maxSafeCurrentA : 999;

  return {
    passed,
    metric: `${round(args.traceWidthMil, 1)} mil (${round(maxSafeCurrentA, 2)} A rated)`,
    limit: `${round(minWidthMil, 1)} mil min (${args.currentA} A @ ΔT=${tempRiseC}°C)`,
    marginPercent: round(marginPct, 1),
    formula: `IPC-2221: I = ${k} × ΔT^0.44 × A^0.725 (A = W × ${round(thicknessMil, 3)} mil)`,
    explanation: passed
      ? `${args.netName}: ${args.traceWidthMil} mil (${copperOz} oz ${layerType}) carries up to ${round(maxSafeCurrentA, 2)} A vs ${args.currentA} A required (+${round(marginPct, 1)}% width margin).`
      : `${args.netName}: IPC-2221 VIOLATION — ${args.traceWidthMil} mil (${copperOz} oz ${layerType}) supports only ${round(maxSafeCurrentA, 2)} A at ΔT=${tempRiseC}°C, which is ${round(overloadRatio, 2)}× overloaded at ${args.currentA} A. Widen to ≥ ${round(minWidthMil, 1)} mil (or pour polygon/2 oz Cu).`,
    raw: {
      netName: args.netName,
      currentA: args.currentA,
      traceWidthMil: args.traceWidthMil,
      minWidthMil: round(minWidthMil, 1),
      maxSafeCurrentA: round(maxSafeCurrentA, 2),
      overloadRatio: round(overloadRatio, 2),
      copperOz,
      tempRiseC,
      layerType,
    },
  };
}

export function verifyCapacitorDerating(args: {
  designator: string;
  railVoltageV: number;
  ratedVoltageV: number;
  minDeratingPct?: number;
  capacitorType?: string;
}): ToolResultPayload {
  const minDeratingPct = args.minDeratingPct ?? 50;
  const deratingFactor = 1 - minDeratingPct / 100;
  const actualMarginPct = ((args.ratedVoltageV - args.railVoltageV) / args.ratedVoltageV) * 100;
  const requiredRatedV = args.railVoltageV / deratingFactor;
  const passed = args.ratedVoltageV >= requiredRatedV;

  return {
    passed,
    metric: `${args.ratedVoltageV} V rated (${round(actualMarginPct, 1)}% headroom)`,
    limit: `≥ ${round(requiredRatedV, 1)} V (${minDeratingPct}% derating on ${args.railVoltageV} V rail)`,
    marginPercent: round(actualMarginPct - minDeratingPct, 1),
    formula: `V_rated_min = V_rail / (1 - d/100) ; Margin = (V_rated - V_rail) / V_rated`,
    explanation: passed
      ? `${args.designator}: ${args.ratedVoltageV} V rating on ${args.railVoltageV} V rail delivers ${round(actualMarginPct, 1)}% headroom, meeting the ${minDeratingPct}% ${args.capacitorType ?? "MLCC"} derating guideline.`
      : `${args.designator}: DERATING VIOLATION — ${args.ratedVoltageV} V rating on a ${args.railVoltageV} V rail leaves only ${round(actualMarginPct, 1)}% headroom (requires ≥ ${round(requiredRatedV, 1)} V for ${minDeratingPct}% derating; recommend next standard ≥ 50 V rating).`,
    raw: {
      designator: args.designator,
      railVoltageV: args.railVoltageV,
      ratedVoltageV: args.ratedVoltageV,
      actualMarginPct: round(actualMarginPct, 1),
      requiredRatedV: round(requiredRatedV, 1),
      minDeratingPct,
    },
  };
}

export function verifyStructuralFloorLoad(args: {
  equipmentLabel: string;
  massKg: number;
  lengthM: number;
  widthM: number;
  maxKnPerM2: number;
}): ToolResultPayload {
  const G = 9.80665;
  const areaM2 = args.lengthM * args.widthM;
  const forceKn = (args.massKg * G) / 1000;
  const pressureKnM2 = forceKn / areaM2;
  const safetyFactor = args.maxKnPerM2 / pressureKnM2;
  const marginPct = ((args.maxKnPerM2 - pressureKnM2) / args.maxKnPerM2) * 100;
  const passed = pressureKnM2 <= args.maxKnPerM2;

  return {
    passed,
    metric: `${round(pressureKnM2, 2)} kN/m² (${round(areaM2, 2)} m² footprint)`,
    limit: `${args.maxKnPerM2} kN/m² slab capacity`,
    marginPercent: round(marginPct, 1),
    formula: `P = (m × 9.80665 / 1000) / (L × W)`,
    explanation: passed
      ? `${args.equipmentLabel}: ${round(pressureKnM2, 2)} kN/m² is within the ${args.maxKnPerM2} kN/m² rated mezzanine slab (safety factor ${round(safetyFactor, 2)}×).`
      : `${args.equipmentLabel}: STRUCTURAL OVERLOAD — ${args.massKg} kg across ${args.lengthM}m × ${args.widthM}m (${round(areaM2, 2)} m²) exerts ${round(pressureKnM2, 2)} kN/m², exceeding the ${args.maxKnPerM2} kN/m² slab rating by ${round(((pressureKnM2 - args.maxKnPerM2) / args.maxKnPerM2) * 100, 1)}% (SF=${round(safetyFactor, 2)}×). Requires steel spreader skid or floor reinforcement.`,
    raw: {
      equipmentLabel: args.equipmentLabel,
      massKg: args.massKg,
      areaM2: round(areaM2, 2),
      forceKn: round(forceKn, 2),
      pressureKnM2: round(pressureKnM2, 2),
      maxKnPerM2: args.maxKnPerM2,
      safetyFactor: round(safetyFactor, 2),
    },
  };
}

export function verifyClearanceDimension(args: {
  featureLabel: string;
  measuredMm: number;
  limitMm: number;
  standardRef: string;
  mode?: "min" | "max";
}): ToolResultPayload {
  const mode = args.mode ?? "min";
  const passed = mode === "min" ? args.measuredMm >= args.limitMm : args.measuredMm <= args.limitMm;
  const deltaMm = mode === "min" ? args.measuredMm - args.limitMm : args.limitMm - args.measuredMm;
  const marginPct = args.limitMm > 0 ? (deltaMm / args.limitMm) * 100 : 0;

  return {
    passed,
    metric: `${args.measuredMm} mm`,
    limit: `${mode === "min" ? "≥" : "≤"} ${args.limitMm} mm (${args.standardRef})`,
    marginPercent: round(marginPct, 1),
    formula: mode === "min" ? "Δ = measured - min_required ≥ 0" : "Δ = max_allowed - measured ≥ 0",
    explanation: passed
      ? `${args.featureLabel}: ${args.measuredMm} mm complies with ${args.standardRef} (${mode === "min" ? "≥" : "≤"} ${args.limitMm} mm, margin ${deltaMm >= 0 ? "+" : ""}${round(deltaMm, 0)} mm).`
      : `${args.featureLabel}: CLEARANCE VIOLATION — measured ${args.measuredMm} mm fails ${args.standardRef} (${mode === "min" ? "≥" : "≤"} ${args.limitMm} mm) by ${Math.abs(round(deltaMm, 0))} mm (${round(marginPct, 1)}%).`,
    raw: {
      featureLabel: args.featureLabel,
      measuredMm: args.measuredMm,
      limitMm: args.limitMm,
      deltaMm: round(deltaMm, 1),
      standardRef: args.standardRef,
      mode,
    },
  };
}

export function verifyBomReconciliation(args: {
  partNumber: string;
  drawingCallout: string;
  drawingCount: number;
  bomQty: number;
  unitCostUsd: number;
}): ToolResultPayload {
  const diff = args.drawingCount - args.bomQty;
  const costDeltaUsd = diff * args.unitCostUsd;
  const passed = diff === 0;

  return {
    passed,
    metric: `Drawing: ${args.drawingCount} vs BOM: ${args.bomQty}`,
    limit: "Exact 1:1 count reconciliation",
    marginPercent: args.bomQty > 0 ? round((-Math.abs(diff) / args.bomQty) * 100, 1) : diff === 0 ? 0 : -100,
    formula: "Δ_qty = count_drawing - qty_bom ; Δ_cost = Δ_qty × unit_cost",
    explanation: passed
      ? `${args.partNumber} (${args.drawingCallout}): Reconciled exactly (${args.drawingCount} drawn = ${args.bomQty} in BOM).`
      : diff > 0
        ? `${args.partNumber} (${args.drawingCallout}): BOM SHORTFALL — drawing shows ${args.drawingCount} unit(s) but BOM allocates only ${args.bomQty}. Unbudgeted procurement delta: +$${round(costDeltaUsd, 2)} (${diff} missing unit${diff === 1 ? "" : "s"}).`
        : `${args.partNumber} (${args.drawingCallout}): BOM OVER-PROVISION / UNPLACED PART — BOM lists ${args.bomQty} unit(s) but drawing shows ${args.drawingCount}. Cost/population discrepancy: -$${round(Math.abs(costDeltaUsd), 2)}.`,
    raw: {
      partNumber: args.partNumber,
      drawingCallout: args.drawingCallout,
      drawingCount: args.drawingCount,
      bomQty: args.bomQty,
      deltaQty: diff,
      unitCostUsd: args.unitCostUsd,
      costDeltaUsd: round(costDeltaUsd, 2),
    },
  };
}

export const ENGINEERING_TOOL_DEFINITIONS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "verify_electrical_load",
      description:
        "Calculate NEC 3-phase motor full-load current (Table 430.250 or exact formula) and verify conductor AWG ampacity against NEC 310.16 (75°C Cu) with 125% continuous factor.",
      parameters: {
        type: "object",
        properties: {
          circuitLabel: { type: "string", description: "Circuit or motor ID, e.g. M1 Feeder" },
          motorHp: { type: "number", description: "Motor horsepower (optional if loadCurrentA given)" },
          loadCurrentA: { type: "number", description: "Known load current in amps" },
          voltageV: { type: "number", description: "Nominal system voltage, e.g. 480" },
          phases: { type: "number", description: "1 or 3 phase (default 3)" },
          wireAwg: { type: "string", description: "Wire gauge shown on blueprint, e.g. '14 AWG'" },
          continuousFactor: { type: "number", description: "Safety multiplier (default 1.25)" },
        },
        required: ["circuitLabel", "voltageV", "wireAwg"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "verify_pcb_trace_ampacity",
      description:
        "Verify PCB copper trace width against IPC-2221 ampacity equation I = k * dT^0.44 * A^0.725.",
      parameters: {
        type: "object",
        properties: {
          netName: { type: "string", description: "Net or power rail label, e.g. 5V_JETSON_PWR" },
          currentA: { type: "number", description: "Peak or continuous current in amperes" },
          traceWidthMil: { type: "number", description: "Trace width called out on schematic in mils" },
          copperOz: { type: "number", description: "Copper weight in oz/ft² (default 1.0)" },
          tempRiseC: { type: "number", description: "Allowed temperature rise in °C (default 10)" },
          layerType: { type: "string", enum: ["external", "internal"] },
        },
        required: ["netName", "currentA", "traceWidthMil"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "verify_capacitor_derating",
      description:
        "Check capacitor voltage rating against supply rail voltage using enterprise derating policy (default 50% derating for MLCCs).",
      parameters: {
        type: "object",
        properties: {
          designator: { type: "string", description: "Reference designator, e.g. C1, C2" },
          railVoltageV: { type: "number", description: "Nominal DC rail voltage in V" },
          ratedVoltageV: { type: "number", description: "Capacitor rated voltage from BOM in V" },
          minDeratingPct: { type: "number", description: "Minimum required voltage headroom % (default 50)" },
          capacitorType: { type: "string", description: "MLCC, Tantalum, Electrolytic, etc." },
        },
        required: ["designator", "railVoltageV", "ratedVoltageV"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "verify_structural_floor_load",
      description:
        "Calculate distributed floor load pressure in kN/m² from equipment mass and footprint dimensions, compared against slab rating.",
      parameters: {
        type: "object",
        properties: {
          equipmentLabel: { type: "string", description: "Equipment tag, e.g. Skid-B2" },
          massKg: { type: "number", description: "Total operating mass in kg" },
          lengthM: { type: "number", description: "Footprint length in meters" },
          widthM: { type: "number", description: "Footprint width in meters" },
          maxKnPerM2: { type: "number", description: "Rated slab capacity in kN/m²" },
        },
        required: ["equipmentLabel", "massKg", "lengthM", "widthM", "maxKnPerM2"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "verify_clearance_dimension",
      description:
        "Check a measured spatial clearance or egress width in millimeters against an engineering or building code limit.",
      parameters: {
        type: "object",
        properties: {
          featureLabel: { type: "string", description: "Component or corridor label" },
          measuredMm: { type: "number", description: "Measured dimension on blueprint in mm" },
          limitMm: { type: "number", description: "Required code limit in mm" },
          standardRef: { type: "string", description: "Standard citation, e.g. IEC-61439-4.2" },
          mode: { type: "string", enum: ["min", "max"], description: "min for required minimum clearance, max for maximum travel distance" },
        },
        required: ["featureLabel", "measuredMm", "limitMm", "standardRef"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "verify_bom_reconciliation",
      description:
        "Reconcile physical part count visible on the drawing against BOM quantity and calculate financial cost delta in USD.",
      parameters: {
        type: "object",
        properties: {
          partNumber: { type: "string", description: "BOM part number" },
          drawingCallout: { type: "string", description: "Drawing reference tags, e.g. SPD-1..4" },
          drawingCount: { type: "number", description: "Count visually present on blueprint" },
          bomQty: { type: "number", description: "Quantity listed in BOM" },
          unitCostUsd: { type: "number", description: "Unit cost in USD" },
        },
        required: ["partNumber", "drawingCallout", "drawingCount", "bomQty", "unitCostUsd"],
      },
    },
  },
];

export function executeEngineeringTool(
  toolName: string,
  args: Record<string, unknown>
): ToolResultPayload {
  switch (toolName) {
    case "verify_electrical_load":
      return verifyElectricalLoad(args as Parameters<typeof verifyElectricalLoad>[0]);
    case "verify_pcb_trace_ampacity":
      return verifyPcbTraceAmpacity(args as Parameters<typeof verifyPcbTraceAmpacity>[0]);
    case "verify_capacitor_derating":
      return verifyCapacitorDerating(args as Parameters<typeof verifyCapacitorDerating>[0]);
    case "verify_structural_floor_load":
      return verifyStructuralFloorLoad(args as Parameters<typeof verifyStructuralFloorLoad>[0]);
    case "verify_clearance_dimension":
      return verifyClearanceDimension(args as Parameters<typeof verifyClearanceDimension>[0]);
    case "verify_bom_reconciliation":
      return verifyBomReconciliation(args as Parameters<typeof verifyBomReconciliation>[0]);
    default:
      return {
        passed: false,
        metric: "Unknown tool",
        limit: "Registered engineering calculator",
        marginPercent: -100,
        formula: "N/A",
        explanation: `Tool "${toolName}" is not registered.`,
        raw: { toolName },
      };
  }
}
