export type Severity = "CRITICAL" | "WARNING" | "VERIFIED";

export type AuditMode = "demo" | "live";

export type BoardSide = "top" | "bottom";

export type CascadeStageId = "lightning" | "super_vl" | "ultra";

export type TilerBackend = "nebius-gpu-worker" | "local-sharp-tiler";

/** Normalized bounding box [x, y, w, h] in 0..1 coordinates over the active image. */
export type NormalizedBBox = [number, number, number, number];

export interface BomItem {
  lineId: string;
  partNumber: string;
  description: string;
  specRating: string;
  drawingCallout: string;
  qty: number;
  unitCostUsd: number;
  bboxNorm?: NormalizedBBox;
  boardSide?: BoardSide;
}

export interface SpecClause {
  id: string;
  standard: string;
  title: string;
  requirement: string;
}

export interface KicadNetTrackStats {
  minMm: number;
  maxMm: number;
  minMil: number;
  maxMil: number;
  segments: number;
}

export interface KicadFootprintRef {
  ref: string;
  value?: string;
  xMm: number;
  yMm: number;
  layer: string;
}

export interface KicadPcbSummary {
  formatVersion: string;
  netCount: number;
  segmentCount: number;
  viaCount: number;
  footprintCount: number;
  minPowerTraceMm: number | null;
  netTrackWidthsMm: Record<string, KicadNetTrackStats>;
  footprints: KicadFootprintRef[];
}

export interface KicadDrcSummary {
  errors: number;
  unconnected: number;
  silkOverlaps: number;
  benignLibWarnings: number;
  sampleViolations?: string[];
}

export interface BoardDimensionsMm {
  width: number;
  height: number;
  areaMm2: number;
  layers: number;
  copperOz: number;
}

export interface BlueprintCase {
  id: string;
  code: string;
  title: string;
  discipline: "Electrical" | "PCB / Hardware" | "Architectural / Safety" | "Custom";
  revision: string;
  description: string;
  svgContent?: string;
  bottomSvgContent?: string;
  imageDataUrl?: string;
  imagePublicPath?: string;
  bottomImagePublicPath?: string;
  isRealHardware?: boolean;
  boardDimensionsMm?: BoardDimensionsMm;
  drcSummary?: KicadDrcSummary;
  kicadSummary?: KicadPcbSummary;
  width: number;
  height: number;
  bomCsv: string;
  bomItems: BomItem[];
  specMarkdown: string;
  specClauses: SpecClause[];
  expectedFindingCount?: number;
}

export interface BlueprintTile {
  id: string;
  label: string;
  row: number;
  col: number;
  bboxNorm: NormalizedBBox;
  edgeDensityScore: number;
  dataUrl?: string;
  widthPx: number;
  heightPx: number;
  backend: TilerBackend;
}

export interface ToolResultPayload {
  passed: boolean;
  metric: string;
  limit: string;
  marginPercent: number;
  formula: string;
  explanation: string;
  raw: Record<string, string | number | boolean>;
}

export interface ToolCallRecord {
  id: string;
  toolName: string;
  args: Record<string, unknown>;
  result: ToolResultPayload;
  passed: boolean;
  summary: string;
  durationMs: number;
}

export interface AuditFinding {
  id: string;
  severity: Severity;
  category: string;
  title: string;
  drawingCallout: string;
  tileId: string;
  bboxNorm: NormalizedBBox;
  boardSide?: BoardSide;
  bomLineId?: string;
  specClause: string;
  visualEvidence: string;
  calculationProof: string;
  recommendedAction: string;
  toolCallIds: string[];
}

export interface StageTelemetry {
  stage: CascadeStageId;
  modelId: string;
  status: "pending" | "running" | "complete" | "skipped" | "error";
  ttftMs: number;
  totalMs: number;
  promptTokens: number;
  thinkingTokens: number;
  outputTokens: number;
  tps: number;
  estimatedCostUsd: number;
  activeParamsB: number;
  totalParamsB: number;
  summary?: string;
}

export interface BenchmarkMetricRow {
  pipeline: string;
  modelLabel: string;
  precisionPct: number;
  recallPct: number;
  toolVerifiedPct: number;
  latencySec: number;
  throughputTps: number;
  costPerAuditUsd: number;
  isCascade?: boolean;
}

export interface BenchmarkComparison {
  blueprintCode: string;
  cascadeCostUsd: number;
  monolithicCostUsd: number;
  costSavingsPct: number;
  cascadeLatencyMs: number;
  monolithicLatencyMs: number;
  latencySpeedupX: number;
  avgTps: number;
  thinkingEfficiencyPct: number;
  totalDiscrepanciesFound: number;
  toolCallsVerified: number;
}

export interface AuditSummary {
  disposition: "APPROVED" | "APPROVED WITH WARNINGS" | "REJECT / REVISION REQUIRED";
  complianceScore: number;
  executiveSummary: string;
  revisionOrderMarkdown: string;
  costDeltaUsd: number;
  benchmark: BenchmarkComparison;
  stages: StageTelemetry[];
  tilerBackend: TilerBackend;
  gpuWorkerDevice?: string;
  mode: AuditMode;
  completedAt: string;
}

export type AuditStreamEvent =
  | {
      type: "init";
      blueprintId: string;
      blueprintCode: string;
      mode: AuditMode;
      startedAt: string;
      models: {
        lightning: string;
        super_vl: string;
        ultra: string;
      };
    }
  | {
      type: "tiles_ready";
      backend: TilerBackend;
      gpuWorkerDevice?: string;
      overviewDataUrl?: string;
      tiles: BlueprintTile[];
      tilingMs: number;
    }
  | {
      type: "stage_start";
      stage: CascadeStageId;
      modelId: string;
      activeParamsB: number;
      totalParamsB: number;
      purpose: string;
    }
  | {
      type: "thinking_delta";
      stage: CascadeStageId;
      text: string;
    }
  | {
      type: "tool_call";
      stage: CascadeStageId;
      callId: string;
      toolName: string;
      args: Record<string, unknown>;
    }
  | {
      type: "tool_result";
      stage: CascadeStageId;
      record: ToolCallRecord;
    }
  | {
      type: "content_delta";
      stage: CascadeStageId;
      text: string;
    }
  | {
      type: "finding";
      finding: AuditFinding;
    }
  | {
      type: "stage_complete";
      telemetry: StageTelemetry;
    }
  | {
      type: "audit_complete";
      summary: AuditSummary;
    }
  | {
      type: "error";
      code: string;
      message: string;
      recoverable: boolean;
    };

export interface SystemStatus {
  nebiusConfigured: boolean;
  baseUrl: string;
  models: {
    lightning: string;
    vl: string;
    ultra: string;
  };
  gpuWorkerConfigured: boolean;
  gpuWorkerUrl?: string;
  gpuWorkerHealth?: {
    reachable: boolean;
    device?: string;
    cudaAvailable?: boolean;
    vramGb?: number;
    error?: string;
  };
}
