"use client";

import { useCallback, useRef, useState } from "react";
import type {
  AuditFinding,
  AuditMode,
  AuditStreamEvent,
  AuditSummary,
  BlueprintCase,
  BlueprintTile,
  CascadeStageId,
  NormalizedBBox,
  StageTelemetry,
  SystemStatus,
  TilerBackend,
  ToolCallRecord,
} from "@/lib/types";
import { HeaderBar, type WorkbenchTab } from "./HeaderBar";
import { BlueprintCanvas } from "./BlueprintCanvas";
import { CascadeInspector } from "./CascadeInspector";
import { BomSpecDrawer } from "./BomSpecDrawer";
import { TileInspectorView } from "./TileInspectorView";
import { BenchmarkLabView } from "./BenchmarkLabView";
import { NebiusArchitectureView } from "./NebiusArchitectureView";
import { CustomUploadModal } from "./CustomUploadModal";

function createInitialStages(status: SystemStatus): Record<CascadeStageId, StageTelemetry> {
  return {
    lightning: {
      stage: "lightning",
      modelId: status.models.lightning,
      status: "pending",
      ttftMs: 0,
      totalMs: 0,
      promptTokens: 0,
      thinkingTokens: 0,
      outputTokens: 0,
      tps: 0,
      estimatedCostUsd: 0,
      activeParamsB: 3,
      totalParamsB: 30,
    },
    super_vl: {
      stage: "super_vl",
      modelId: status.models.vl,
      status: "pending",
      ttftMs: 0,
      totalMs: 0,
      promptTokens: 0,
      thinkingTokens: 0,
      outputTokens: 0,
      tps: 0,
      estimatedCostUsd: 0,
      activeParamsB: 12,
      totalParamsB: 120,
    },
    ultra: {
      stage: "ultra",
      modelId: status.models.ultra,
      status: "pending",
      ttftMs: 0,
      totalMs: 0,
      promptTokens: 0,
      thinkingTokens: 0,
      outputTokens: 0,
      tps: 0,
      estimatedCostUsd: 0,
      activeParamsB: 55,
      totalParamsB: 550,
    },
  };
}

interface WorkbenchShellProps {
  initialBlueprints: BlueprintCase[];
  initialStatus: SystemStatus;
}

export function WorkbenchShell({ initialBlueprints, initialStatus }: WorkbenchShellProps) {
  const [blueprints, setBlueprints] = useState<BlueprintCase[]>(initialBlueprints);
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(
    initialBlueprints[0]?.id || ""
  );
  const [mode, setMode] = useState<AuditMode>(
    initialStatus.nebiusConfigured ? "live" : "demo"
  );
  const [status] = useState<SystemStatus>(initialStatus);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("workbench");
  const [uploadOpen, setUploadOpen] = useState(false);

  const [tiles, setTiles] = useState<BlueprintTile[]>([]);
  const [overviewDataUrl, setOverviewDataUrl] = useState<string | null>(null);
  const [tilerBackend, setTilerBackend] = useState<TilerBackend | null>(null);
  const [gpuWorkerDevice, setGpuWorkerDevice] = useState<string | undefined>(undefined);
  const [tilingMs, setTilingMs] = useState<number | null>(null);
  const [isTiling, setIsTiling] = useState(false);

  const [stages, setStages] = useState<Record<CascadeStageId, StageTelemetry>>(() =>
    createInitialStages(initialStatus)
  );
  const [thinkingLog, setThinkingLog] = useState("");
  const [toolRecords, setToolRecords] = useState<ToolCallRecord[]>([]);
  const [findings, setFindings] = useState<AuditFinding[]>([]);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [highlightedBBox, setHighlightedBBox] = useState<NormalizedBBox | null>(null);
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const activeBlueprint =
    blueprints.find((b) => b.id === selectedBlueprintId) ?? blueprints[0];

  const resetAuditState = useCallback(() => {
    setStages(createInitialStages(status));
    setThinkingLog("");
    setToolRecords([]);
    setFindings([]);
    setSelectedFindingId(null);
    setHighlightedBBox(null);
    setSummary(null);
    setErrorMsg(null);
  }, [status]);

  const handleSelectBlueprint = useCallback(
    (id: string) => {
      if (abortRef.current) abortRef.current.abort();
      setIsAuditing(false);
      setSelectedBlueprintId(id);
      setTiles([]);
      setOverviewDataUrl(null);
      setTilerBackend(null);
      setTilingMs(null);
      resetAuditState();
    },
    [resetAuditState]
  );

  const handleStopAudit = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsAuditing(false);
  };

  const handleGenerateTiles = useCallback(async () => {
    if (!activeBlueprint) return;
    setIsTiling(true);
    try {
      const isCustom = activeBlueprint.discipline === "Custom";
      const res = await fetch("/api/tiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isCustom
            ? {
                imageDataUrl: activeBlueprint.imageDataUrl,
                svgContent: activeBlueprint.svgContent,
              }
            : { blueprintId: activeBlueprint.id }
        ),
      });
      if (!res.ok) throw new Error("Failed to generate tiles");
      const data = await res.json();
      setTiles(data.tiles || []);
      setOverviewDataUrl(data.overviewDataUrl || null);
      setTilerBackend(data.backend || "local-sharp-tiler");
      setGpuWorkerDevice(data.gpuWorkerDevice);
      setTilingMs(data.tilingMs ?? null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Tile generation failed.");
    } finally {
      setIsTiling(false);
    }
  }, [activeBlueprint]);

  const handleRunAudit = async () => {
    if (!activeBlueprint) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    resetAuditState();
    setActiveTab("workbench");
    setIsAuditing(true);

    try {
      const isCustom = activeBlueprint.discipline === "Custom";
      const res = await fetch("/api/audit/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(
          isCustom
            ? {
                mode,
                customBlueprint: {
                  code: activeBlueprint.code,
                  title: activeBlueprint.title,
                  imageDataUrl: activeBlueprint.imageDataUrl,
                  svgContent: activeBlueprint.svgContent,
                  bomCsv: activeBlueprint.bomCsv,
                  specMarkdown: activeBlueprint.specMarkdown,
                },
              }
            : {
                mode,
                blueprintId: activeBlueprint.id,
              }
        ),
      });

      if (!res.ok || !res.body) {
        const errText = await res.text();
        setErrorMsg(`Audit request failed: ${errText || res.statusText}`);
        setIsAuditing(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";

        for (const frame of frames) {
          const line = frame.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          const evt = JSON.parse(jsonStr) as AuditStreamEvent;
          switch (evt.type) {
            case "tiles_ready":
              setTiles(evt.tiles);
              setOverviewDataUrl(evt.overviewDataUrl || null);
              setTilerBackend(evt.backend);
              setGpuWorkerDevice(evt.gpuWorkerDevice);
              setTilingMs(evt.tilingMs);
              break;
            case "stage_start":
              setStages((prev) => ({
                ...prev,
                [evt.stage]: {
                  ...prev[evt.stage],
                  modelId: evt.modelId,
                  status: "running",
                },
              }));
              setThinkingLog((prev) => `${prev}${prev ? "\n" : ""}[${evt.stage.toUpperCase()}] ${evt.purpose}...\n`);
              break;
            case "thinking_delta":
              setThinkingLog((prev) => prev + evt.text);
              break;
            case "tool_result":
              setToolRecords((prev) => [...prev, evt.record]);
              break;
            case "finding":
              setFindings((prev) => {
                const next = [...prev, evt.finding];
                return next;
              });
              setSelectedFindingId((prev) => prev ?? evt.finding.id);
              break;
            case "stage_complete":
              setStages((prev) => ({
                ...prev,
                [evt.telemetry.stage]: evt.telemetry,
              }));
              break;
            case "audit_complete":
              setSummary(evt.summary);
              break;
            case "error":
              setErrorMsg(evt.message);
              break;
            default:
              break;
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setErrorMsg(err instanceof Error ? err.message : "Streaming error.");
      }
    } finally {
      setIsAuditing(false);
    }
  };

  const handleCustomBlueprintAdded = (bp: BlueprintCase) => {
    setBlueprints((prev) => [bp, ...prev]);
    handleSelectBlueprint(bp.id);
    setActiveTab("workbench");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#070B14] text-slate-100">
      <HeaderBar
        blueprints={blueprints}
        selectedBlueprintId={activeBlueprint.id}
        onSelectBlueprint={handleSelectBlueprint}
        onOpenUpload={() => setUploadOpen(true)}
        mode={mode}
        onChangeMode={setMode}
        status={status}
        isAuditing={isAuditing}
        onRunAudit={handleRunAudit}
        onStopAudit={handleStopAudit}
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          if (tab === "tiles" && tiles.length === 0 && !isTiling) {
            void handleGenerateTiles();
          }
        }}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 lg:p-5">
        {activeTab === "workbench" && (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <BlueprintCanvas
                  blueprint={activeBlueprint}
                  tiles={tiles}
                  findings={findings}
                  selectedFindingId={selectedFindingId}
                  highlightedBBox={highlightedBBox}
                  onSelectFinding={(id) => setSelectedFindingId(id)}
                  isAuditing={isAuditing}
                />
              </div>

              <div className="lg:col-span-4">
                <CascadeInspector
                  stages={stages}
                  thinkingLog={thinkingLog}
                  toolRecords={toolRecords}
                  findings={findings}
                  selectedFindingId={selectedFindingId}
                  onSelectFinding={(id) => setSelectedFindingId(id)}
                  summary={summary}
                  errorMsg={errorMsg}
                  blueprintCode={activeBlueprint.code}
                />
              </div>
            </div>

            <BomSpecDrawer
              blueprint={activeBlueprint}
              findings={findings}
              onHighlightBBox={setHighlightedBBox}
              onSelectFinding={(id) => setSelectedFindingId(id)}
            />
          </div>
        )}

        {activeTab === "tiles" && (
          <TileInspectorView
            blueprintCode={activeBlueprint.code}
            tiles={tiles}
            overviewDataUrl={overviewDataUrl}
            findings={findings}
            backend={tilerBackend}
            gpuWorkerDevice={gpuWorkerDevice}
            tilingMs={tilingMs}
            isLoading={isTiling}
            onGenerateTiles={() => void handleGenerateTiles()}
            onSelectFinding={(id) => {
              setSelectedFindingId(id);
              setActiveTab("workbench");
            }}
          />
        )}

        {activeTab === "benchmarks" && <BenchmarkLabView />}

        {activeTab === "architecture" && <NebiusArchitectureView status={status} />}
      </main>

      <footer className="border-t border-[#162035] bg-[#080D18] px-5 py-2.5 font-mono text-[10px] text-slate-500">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
          <span>
            BlueprintAuditor VL (MIT License) · Nebius AI Builder Hackathon — Best Use of NVIDIA
          </span>
          <span>
            Direct endpoint: {status.baseUrl} · Zero third-party routers
          </span>
        </div>
      </footer>

      <CustomUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSubmitBlueprint={handleCustomBlueprintAdded}
      />
    </div>
  );
}
