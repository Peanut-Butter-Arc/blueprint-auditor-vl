"use client";

import { useMemo, useRef, useState } from "react";
import { Eye, Grid3x3, Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import type { AuditFinding, BlueprintCase, BlueprintTile, NormalizedBBox } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BlueprintCanvasProps {
  blueprint: BlueprintCase;
  tiles: BlueprintTile[];
  findings: AuditFinding[];
  selectedFindingId: string | null;
  highlightedBBox: NormalizedBBox | null;
  onSelectFinding: (id: string) => void;
  isAuditing: boolean;
}

const SEVERITY_STYLES = {
  CRITICAL: {
    border: "border-rose-500",
    bg: "bg-rose-500/14",
    pin: "bg-rose-600 text-white border-rose-300/60",
  },
  WARNING: {
    border: "border-amber-400",
    bg: "bg-amber-400/14",
    pin: "bg-amber-500 text-[#120d00] border-amber-200/70",
  },
  VERIFIED: {
    border: "border-emerald-400",
    bg: "bg-emerald-500/10",
    pin: "bg-emerald-500 text-[#04140b] border-emerald-200/70",
  },
};

export function BlueprintCanvas({
  blueprint,
  tiles,
  findings,
  selectedFindingId,
  highlightedBBox,
  onSelectFinding,
  isAuditing,
}: BlueprintCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [showTiles, setShowTiles] = useState(true);
  const [showFindings, setShowFindings] = useState(true);
  const [cursorNorm, setCursorNorm] = useState<{ x: number; y: number } | null>(null);

  const imageSrc = useMemo(() => {
    if (blueprint.imageDataUrl) return blueprint.imageDataUrl;
    if (blueprint.svgContent) {
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(blueprint.svgContent)}`;
    }
    return "";
  }, [blueprint.imageDataUrl, blueprint.svgContent]);

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((z) => Math.max(0.6, Math.min(2.6, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    setIsDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setCursorNorm({ x: nx, y: ny });

    if (!isDragging) return;
    setPan({
      x: dragOrigin.current.panX + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.panY + (e.clientY - dragOrigin.current.y),
    });
  };

  const handlePointerUp = () => setIsDragging(false);

  const selectedFinding = findings.find((f) => f.id === selectedFindingId) || null;

  return (
    <div className="relative flex h-[470px] flex-col overflow-hidden rounded-xl border border-[#1E2A42] bg-[#070B14] lg:h-[540px]">
      {/* Canvas Toolbar HUD */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#182338] bg-[#0A1120]/90 px-3 py-2">
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[#7DD3FC]">
            {blueprint.code}
          </span>
          <span className="hidden truncate text-slate-300 sm:inline">{blueprint.title}</span>
          {isAuditing && (
            <span className="inline-flex items-center gap-1 rounded bg-[#76B900]/15 px-1.5 py-0.5 text-[10px] text-[#A8F02B]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#76B900]" />
              Inspecting tiles
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowTiles((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] transition",
              showTiles
                ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#7DD3FC]"
                : "border-[#23314D] bg-[#0E1628] text-slate-400"
            )}
          >
            <Grid3x3 className="h-3 w-3" />
            Tiles ({tiles.length || 6})
          </button>

          <button
            type="button"
            onClick={() => setShowFindings((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] transition",
              showFindings
                ? "border-[#76B900]/50 bg-[#76B900]/15 text-[#A8F02B]"
                : "border-[#23314D] bg-[#0E1628] text-slate-400"
            )}
          >
            <Eye className="h-3 w-3" />
            Boxes ({findings.length})
          </button>

          <div className="mx-1 h-4 w-px bg-[#22304B]" />

          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="rounded border border-[#23314D] bg-[#0E1628] p-1 text-slate-300 hover:text-white"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="w-10 text-center font-mono text-[10px] text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
            className="rounded border border-[#23314D] bg-[#0E1628] p-1 text-slate-300 hover:text-white"
          >
            <Plus className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label="Reset zoom"
            onClick={handleReset}
            className="rounded border border-[#23314D] bg-[#0E1628] p-1 text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Drafting Surface */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={cn(
          "blueprint-dot-bg relative flex flex-1 items-center justify-center overflow-hidden p-3 select-none",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
      >
        <div
          className="relative aspect-[16/10] w-full max-w-[980px] transition-transform duration-100"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* Blueprint Sheet Image */}
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt={`${blueprint.code} ${blueprint.title}`}
              draggable={false}
              className="h-full w-full rounded-md border border-[#2A3B5C] object-contain shadow-[0_20px_60px_rgba(0,0,0,0.65)]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-md border border-dashed border-[#2A3B5C] font-mono text-xs text-slate-500">
              No blueprint image loaded
            </div>
          )}

          {/* Multi-scale Tile Grid Overlay */}
          {showTiles && tiles.length > 0 && (
            <div className="pointer-events-none absolute inset-0">
              {tiles.map((tile) => {
                const isSelectedTile = selectedFinding?.tileId === tile.id;
                return (
                  <div
                    key={tile.id}
                    style={{
                      left: `${tile.bboxNorm[0] * 100}%`,
                      top: `${tile.bboxNorm[1] * 100}%`,
                      width: `${tile.bboxNorm[2] * 100}%`,
                      height: `${tile.bboxNorm[3] * 100}%`,
                    }}
                    className={cn(
                      "absolute border border-dashed transition-colors",
                      isSelectedTile
                        ? "border-[#38BDF8] bg-[#38BDF8]/8"
                        : "border-[#38BDF8]/35"
                    )}
                  >
                    <span className="absolute right-1.5 top-1.5 rounded bg-[#070B14]/88 px-1.5 py-0.5 font-mono text-[9px] text-[#7DD3FC]">
                      {tile.id} · E:{tile.edgeDensityScore}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* BOM Row Temporary Highlight */}
          {highlightedBBox && (
            <div
              style={{
                left: `${highlightedBBox[0] * 100}%`,
                top: `${highlightedBBox[1] * 100}%`,
                width: `${highlightedBBox[2] * 100}%`,
                height: `${highlightedBBox[3] * 100}%`,
              }}
              className="pointer-events-none absolute rounded border-2 border-[#38BDF8] bg-[#38BDF8]/12 shadow-[0_0_24px_rgba(56,189,248,0.4)]"
            />
          )}

          {/* Finding Bounding Boxes */}
          {showFindings &&
            findings.map((finding) => {
              const style = SEVERITY_STYLES[finding.severity];
              const isSelected = selectedFindingId === finding.id;
              return (
                <button
                  key={finding.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFinding(finding.id);
                  }}
                  style={{
                    left: `${finding.bboxNorm[0] * 100}%`,
                    top: `${finding.bboxNorm[1] * 100}%`,
                    width: `${finding.bboxNorm[2] * 100}%`,
                    height: `${finding.bboxNorm[3] * 100}%`,
                  }}
                  className={cn(
                    "absolute rounded border-2 text-left transition-all hover:z-20",
                    style.border,
                    style.bg,
                    isSelected ? "z-30 ring-2 ring-white/80" : "z-10 opacity-90 hover:opacity-100",
                    isSelected && finding.severity === "CRITICAL" && "bbox-active-critical"
                  )}
                >
                  <span
                    className={cn(
                      "absolute -top-[22px] left-0 inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold shadow-md",
                      style.pin
                    )}
                  >
                    {finding.id} · {finding.severity}
                  </span>
                </button>
              );
            })}
        </div>
      </div>

      {/* Bottom Status Strip */}
      <div className="flex items-center justify-between border-t border-[#182338] bg-[#0A1120]/95 px-3 py-1.5 font-mono text-[10px] text-slate-400">
        <div className="flex items-center gap-3">
          <span>
            Sheet: <strong className="text-slate-200">{blueprint.width}×{blueprint.height} px</strong>
          </span>
          {cursorNorm && (
            <span>
              Norm XY:{" "}
              <strong className="text-[#38BDF8]">
                ({cursorNorm.x.toFixed(3)}, {cursorNorm.y.toFixed(3)})
              </strong>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Maximize2 className="h-3 w-3 text-slate-500" />
          <span className="hidden sm:inline">Drag to pan · Ctrl+Wheel to zoom · Click box to inspect</span>
        </div>
      </div>
    </div>
  );
}
