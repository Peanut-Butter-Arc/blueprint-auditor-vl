import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { executeEngineeringTool } from "@/lib/engineering/tools";
import { BLUEPRINT_SAMPLES, getBlueprintSampleById } from "@/lib/blueprint/samples";
import { parseKicadDrcJson, parseKicadPcb } from "@/lib/blueprint/kicadParser";
import { generateBlueprintTiles } from "@/lib/blueprint/tiler";
import { runDemoReplayCascade, runLiveNemotronCascade } from "@/lib/nebius/cascade";

describe("Deterministic engineering calculator tools", () => {
  it("flags 14 AWG copper feeder on 15HP 480V 3-phase motor (NEC 430.22 / 310.16)", () => {
    const res = executeEngineeringTool("verify_electrical_load", {
      circuitLabel: "M1 Feeder",
      motorHp: 15,
      voltageV: 480,
      phases: 3,
      wireAwg: "14 AWG",
      continuousFactor: 1.25,
    });
    assert.equal(res.passed, false);
    assert.equal(res.raw.flaA, 21);
    assert.equal(res.raw.requiredAmpacityA, 26.25);
    assert.equal(res.raw.recommendedAwg, "10");
  });

  it("passes 6 AWG ground busbar for equivalent 48A check", () => {
    const res = executeEngineeringTool("verify_electrical_load", {
      circuitLabel: "PE Ground Bus",
      loadCurrentA: 48,
      voltageV: 480,
      wireAwg: "6 AWG",
    });
    assert.equal(res.passed, true);
  });

  it("flags 15 mil 1 oz Cu trace carrying 8 A per IPC-2221", () => {
    const res = executeEngineeringTool("verify_pcb_trace_ampacity", {
      netName: "5V_JETSON_PWR",
      currentA: 8,
      traceWidthMil: 15,
      copperOz: 1,
      tempRiseC: 10,
      layerType: "external",
    });
    assert.equal(res.passed, false);
    assert.ok(Number(res.raw.minWidthMil) > 200, `Expected >200 mil, got ${res.raw.minWidthMil}`);
    assert.ok(Number(res.raw.overloadRatio) > 6, `Expected >6x overload, got ${res.raw.overloadRatio}`);
  });

  it("flags 25 V MLCC capacitor on 24 V rail under 50% derating policy", () => {
    const res = executeEngineeringTool("verify_capacitor_derating", {
      designator: "C1",
      railVoltageV: 24,
      ratedVoltageV: 25,
      minDeratingPct: 50,
    });
    assert.equal(res.passed, false);
    assert.equal(res.raw.actualMarginPct, 4);
    assert.equal(res.raw.requiredRatedV, 48);
  });

  it("flags 3,400 kg skid on 2.4m x 2.2m mezzanine slab (4.8 kN/m² limit)", () => {
    const res = executeEngineeringTool("verify_structural_floor_load", {
      equipmentLabel: "SKID-B2",
      massKg: 3400,
      lengthM: 2.4,
      widthM: 2.2,
      maxKnPerM2: 4.8,
    });
    assert.equal(res.passed, false);
    assert.ok(Math.abs(Number(res.raw.pressureKnM2) - 6.31) < 0.05);
  });

  it("checks clearance dimensions for min egress and max fire extinguisher travel", () => {
    const failEgress = executeEngineeringTool("verify_clearance_dimension", {
      featureLabel: "Exit Corridor",
      measuredMm: 880,
      limitMm: 1118,
      standardRef: "IBC-1005.1",
      mode: "min",
    });
    assert.equal(failEgress.passed, false);
    assert.equal(failEgress.raw.deltaMm, -238);

    const passNfpa = executeEngineeringTool("verify_clearance_dimension", {
      featureLabel: "FE-01",
      measuredMm: 18200,
      limitMm: 22800,
      standardRef: "NFPA-10",
      mode: "max",
    });
    assert.equal(passNfpa.passed, true);
  });

  it("reconciles BOM qty shortfall and exact USD delta", () => {
    const res = executeEngineeringTool("verify_bom_reconciliation", {
      partNumber: "SPD-T2-480-40KA",
      drawingCallout: "SPD-1..4",
      drawingCount: 4,
      bomQty: 2,
      unitCostUsd: 185,
    });
    assert.equal(res.passed, false);
    assert.equal(res.raw.deltaQty, 2);
    assert.equal(res.raw.costDeltaUsd, 370);
  });
});

describe("Native KiCad 8/10 PCB & DRC parser", () => {
  it("parses KiCad 8 single-line integer nets and detects power trace widths", () => {
    const sample = `(kicad_pcb (version 20240108)
      (net 1 "BAT+")
      (net 2 "GND")
      (segment (start 0 0) (end 10 0) (width 1.5) (layer "F.Cu") (net 1))
      (segment (start 10 0) (end 20 0) (width 0.3) (layer "F.Cu") (net 2))
      (via (at 10 0) (size 0.6) (drill 0.3) (layers "F.Cu" "B.Cu") (net 1))
    )`;
    const parsed = parseKicadPcb(sample);
    assert.equal(parsed.segmentCount, 2);
    assert.equal(parsed.viaCount, 1);
    assert.equal(parsed.netTrackWidthsMm["BAT+"].minMm, 1.5);
    assert.equal(parsed.minPowerTraceMm, 1.5);
  });

  it("parses KiCad 10 multi-line string nets and catches narrowed BAT+ traces", () => {
    const sample = `(kicad_pcb
      (version 20241229)
      (segment
        (start 1.0 2.0)
        (end 5.0 2.0)
        (width 0.25)
        (layer "F.Cu")
        (net "BAT+")
        (uuid "abc")
      )
      (segment
        (start 5.0 2.0)
        (end 9.0 2.0)
        (width 0.5)
        (layer "B.Cu")
        (net "BAT+")
        (uuid "def")
      )
    )`;
    const parsed = parseKicadPcb(sample);
    assert.equal(parsed.segmentCount, 2);
    assert.equal(parsed.netTrackWidthsMm["BAT+"].minMm, 0.25);
    assert.equal(parsed.netTrackWidthsMm["BAT+"].maxMm, 0.5);
    assert.equal(parsed.minPowerTraceMm, 0.25);
  });

  it("summarizes KiCad DRC JSON separating silkscreen overlaps from benign library warnings", () => {
    const drc = parseKicadDrcJson(
      JSON.stringify({
        violations: [
          { severity: "warning", type: "silk_overlap", description: "J_M_FR vs J_M_RR" },
          { severity: "warning", type: "lib_footprint_mismatch", description: "Custom fp" },
        ],
        unconnected_items: [],
      })
    );
    assert.equal(drc.errors, 0);
    assert.equal(drc.unconnected, 0);
    assert.equal(drc.silkOverlaps, 1);
    assert.equal(drc.benignLibWarnings, 1);
  });
});

describe("Multi-scale blueprint tiler", () => {
  it("generates 6 valid PNG tiles + overview for all 5 built-in boards and blueprints", async () => {
    for (const bp of BLUEPRINT_SAMPLES) {
      const result = await generateBlueprintTiles({
        svgContent: bp.svgContent,
        imagePublicPath: bp.imagePublicPath,
        preferRemoteWorker: false,
      });
      assert.equal(result.tiles.length, 6, `${bp.code} should produce 6 tiles`);
      assert.ok(result.overviewDataUrl.startsWith("data:image/png;base64,"));
      assert.equal(result.backend, "local-sharp-tiler");
      for (const tile of result.tiles) {
        assert.ok(tile.dataUrl?.startsWith("data:image/png;base64,"));
        assert.equal(tile.bboxNorm.length, 4);
        assert.ok(tile.bboxNorm[2] > 0 && tile.bboxNorm[3] > 0);
        assert.ok(tile.edgeDensityScore >= 0 && tile.edgeDensityScore <= 100);
      }
    }
  });
});

describe("3-Tier Nemotron cascade runner", () => {
  it("catches real Sumo V2 Compact IPC-2221 BAT+ and motor trace regressions", async () => {
    const v2 = getBlueprintSampleById("sumo-v2-compact");
    assert.ok(v2, "sumo-v2-compact sample must exist");
    const findings = [];
    let toolResults = 0;

    for await (const evt of runDemoReplayCascade(v2, { fast: true })) {
      if (evt.type === "tool_result") toolResults++;
      if (evt.type === "finding") findings.push(evt.finding);
    }

    assert.equal(toolResults, 4);
    assert.equal(findings.length, 4);
    assert.equal(findings[0].severity, "CRITICAL");
    assert.equal(findings[1].severity, "CRITICAL");
    assert.equal(findings[2].boardSide, "bottom");
    assert.equal(findings[3].severity, "VERIFIED");
  });

  it("streams full staged Demo Replay events with real math verification on E-402", async () => {
    const e402 = getBlueprintSampleById("e-402-motor-panel");
    assert.ok(e402, "e-402-motor-panel sample must exist");
    const events: string[] = [];
    let toolResults = 0;
    let findings = 0;

    for await (const evt of runDemoReplayCascade(e402, { fast: true })) {
      events.push(evt.type);
      if (evt.type === "tool_result") toolResults++;
      if (evt.type === "finding") findings++;
    }

    assert.equal(events[0], "init");
    assert.ok(events.includes("tiles_ready"));
    assert.ok(events.includes("stage_start"));
    assert.ok(events.includes("thinking_delta"));
    assert.ok(events.includes("tool_call"));
    assert.ok(events.includes("stage_complete"));
    assert.equal(events[events.length - 1], "audit_complete");
    assert.equal(toolResults, 4);
    assert.equal(findings, 4);
  });

  it("refuses to spoof live Nebius calls when NEBIUS_API_KEY is missing", async () => {
    const oldKey = process.env.NEBIUS_API_KEY;
    delete process.env.NEBIUS_API_KEY;
    try {
      const evts = [];
      for await (const evt of runLiveNemotronCascade(BLUEPRINT_SAMPLES[0])) {
        evts.push(evt);
      }
      assert.equal(evts.length, 1);
      assert.equal(evts[0].type, "error");
      if (evts[0].type === "error") {
        assert.equal(evts[0].code, "MISSING_NEBIUS_API_KEY");
      }
    } finally {
      if (oldKey !== undefined) process.env.NEBIUS_API_KEY = oldKey;
    }
  });
});
