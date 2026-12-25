"use client";

import { Cpu, Grid3x3, Loader2, RefreshCw } from "lucide-react";
import type { AuditFinding, BlueprintTile, TilerBackend } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TileInspectorViewProps {
  blueprintCode: string;
  tiles: BlueprintTile[];
  overviewDataUrl: string | null;
  findings: AuditFinding[];
  backend: TilerBackend | null;
  gpuWorkerDevice?: string;
  tilingMs: number | null;
  isLoading: boolean;
  onGenerateTiles: () => void;
  onSelectFinding: (id: string) => void;
}

export function TileInspectorView({
  blueprintCode,
  tiles,
  overviewDataUrl,
  findings,
  backend,
  gpuWorkerDevice,
  tilingMs,
  isLoading,
  onGenerateTiles,
  onSelectFinding,
}: TileInspectorViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E2A42] bg-[#0B1221] p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Grid3x3 className="h-4 w-4 text-[#38BDF8]" />
            Multi-Scale Overlapping Tile Inspector — {blueprintCode}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Slices full blueprints into a <span className="font-mono text-slate-200">3×2</span>{" "}
            grid with <span className="font-mono text-slate-200">8%</span> border overlap so no
            callout, resistor label, or dimension arrow is clipped. Ranks tiles by gradient edge
            density before feeding top crops to{" "}
            <span className="font-mono text-[#A8F02B]">Nemotron-3.5-Super-VL</span>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {backend && (
            <div className="rounded-lg border border-[#243757] bg-[#080E1A] px-3 py-1.5 font-mono text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-200">
                <Cpu className="h-3.5 w-3.5 text-[#76B900]" />
                {backend === "nebius-gpu-worker"
                  ? gpuWorkerDevice || "Nebius AI Cloud GPU"
                  : "Local Sharp Multi-Scale Tiler"}
              </div>
              {tilingMs !== null && (
                <div className="text-[10px] text-slate-400">Rasterized & scored in {tilingMs} ms</div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={onGenerateTiles}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 text-xs font-semibold text-[#7DD3FC] transition hover:bg-[#38BDF8]/25 disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {tiles.length > 0 ? "Re-run Tiler" : "Generate Tiles"}
          </button>
        </div>
      </div>

      {tiles.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-[#243452] bg-[#0A1120] text-center">
          <Grid3x3 className="mb-3 h-8 w-8 text-slate-600" />
          <p className="text-sm font-medium text-slate-200">No tiles generated yet for {blueprintCode}</p>
          <p className="mt-1 text-xs text-slate-400">
            Click <strong className="text-[#38BDF8]">Generate Tiles</strong> or run the full audit
            to slice real PNG crops on the server.
          </p>
        </div>
      ) : (
        <>
          {overviewDataUrl && (
            <div className="rounded-xl border border-[#1E2A42] bg-[#0B1221] p-3">
              <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-slate-400">
                <span>GLOBAL OVERVIEW IMAGE (SENT FIRST TO SUPER-VL · [0, 0, 1, 1])</span>
                <span>1024px max width PNG</span>
              </div>
              <div className="overflow-hidden rounded-lg border border-[#1D2B44] bg-[#070B14]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={overviewDataUrl}
                  alt={`${blueprintCode} global overview`}
                  className="mx-auto max-h-64 w-auto object-contain"
                />
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {tiles.map((tile) => {
              const tileFindings = findings.filter((f) => f.tileId === tile.id);
              const highDensity = tile.edgeDensityScore >= 35;
              return (
                <div
                  key={tile.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]"
                >
                  <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-3 py-2 font-mono text-[11px]">
                    <span className="font-bold text-white">{tile.label}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                        highDensity
                          ? "bg-[#76B900]/20 text-[#A8F02B]"
                          : "bg-slate-800 text-slate-400"
                      )}
                    >
                      Edge Score: {tile.edgeDensityScore}
                    </span>
                  </div>

                  <div className="blueprint-dot-bg relative flex h-44 items-center justify-center overflow-hidden p-2">
                    {tile.dataUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={tile.dataUrl}
                        alt={tile.label}
                        className="h-full w-full rounded border border-[#243452] object-contain"
                      />
                    )}
                  </div>

                  <div className="space-y-2 border-t border-[#182338] p-3 font-mono text-[10px]">
                    <div className="flex items-center justify-between text-slate-400">
                      <span>
                        Pixels: <strong className="text-slate-200">{tile.widthPx}×{tile.heightPx}</strong>
                      </span>
                      <span>
                        [{tile.bboxNorm.map((v) => v.toFixed(2)).join(", ")}]
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {tileFindings.length > 0 ? (
                        tileFindings.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onSelectFinding(f.id)}
                            className={cn(
                              "rounded border px-1.5 py-0.5 text-[9px] font-bold transition hover:brightness-125",
                              f.severity === "CRITICAL"
                                ? "border-rose-500/50 bg-rose-500/20 text-rose-300"
                                : f.severity === "WARNING"
                                  ? "border-amber-500/50 bg-amber-500/20 text-amber-300"
                                  : "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                            )}
                          >
                            {f.id} · {f.severity}
                          </button>
                        ))
                      ) : (
                        <span className="text-slate-500">No findings anchored in this tile</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
