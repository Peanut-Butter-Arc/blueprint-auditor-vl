"use client";

import { useMemo, useRef, useState } from "react";
import {
  Download,
  Eye,
  FlipHorizontal2,
  Grid3x3,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import type {
  AuditFinding,
  AuditSummary,
  BlueprintCase,
  BlueprintTile,
  BoardSide,
  NormalizedBBox,
} from "@/lib/types";
import { exportRedlinePng } from "@/lib/blueprint/redlineExport";
import { cn } from "@/lib/utils";

interface BlueprintCanvasProps {
  blueprint: BlueprintCase;
  boardSide: BoardSide;
  onChangeSide: (side: BoardSide) => void;
  tiles: BlueprintTile[];
  findings: AuditFinding[];
  selectedFindingId: string | null;
  highlightedBBox: NormalizedBBox | null;
  onSelectFinding: (id: string) => void;
  summary: AuditSummary | null;
  isAuditing: boolean;
}

const SEVERITY_STYLES = {
  CRITICAL: {
    border: "border-rose-500",
    bg: "bg-rose-500/16",
    pin: "bg-rose-600 text-white border-rose-200/70",
  },
  WARNING: {
    border: "border-amber-400",
    bg: "bg-amber-400/16",
    pin: "bg-amber-500 text-[#120d00] border-amber-100/80",
  },
  VERIFIED: {
    border: "border-emerald-400",
    bg: "bg-emerald-500/12",
    pin: "bg-emerald-500 text-[#04140b] border-emerald-100/80",
  },
};

export function BlueprintCanvas({
  blueprint,
  boardSide,
  onChangeSide,
  tiles,
  findings,
  selectedFindingId,
  highlightedBBox,
  onSelectFinding,
  summary,
  isAuditing,
}: BlueprintCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [showTiles, setShowTiles] = useState(false);
  const [showFindings, setShowFindings] = useState(true);
  const [exporting, setExporting] = useState(false);

  const hasBothSides = Boolean(blueprint.bottomImagePublicPath || blueprint.bottomSvgContent);

  const imageSrc = useMemo(() => {
    if (boardSide === "bottom") {
      if (blueprint.bottomImagePublicPath) return blueprint.bottomImagePublicPath;
      if (blueprint.bottomSvgContent) {
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(blueprint.bottomSvgContent)}`;
      }
    }
    if (blueprint.imagePublicPath) return blueprint.imagePublicPath;
    if (blueprint.imageDataUrl) return blueprint.imageDataUrl;
    if (blueprint.svgContent) {
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(blueprint.svgContent)}`;
    }
    return "";
  }, [
    boardSide,
    blueprint.bottomImagePublicPath,
    blueprint.bottomSvgContent,
    blueprint.imagePublicPath,
    blueprint.imageDataUrl,
    blueprint.svgContent,
  ]);

  const visibleFindings = useMemo(
    () =>
      hasBothSides
        ? findings.filter((f) => (f.boardSide ?? "top") === boardSide)
        : findings,
    [findings, boardSide, hasBothSides]
  );

  const hiddenCount = findings.length - visibleFindings.length;
  const selectedFinding = findings.find((f) => f.id === selectedFindingId) || null;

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
    if (!isDragging) return;
    setPan({
      x: dragOrigin.current.panX + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.panY + (e.clientY - dragOrigin.current.y),
    });
  };

  const handlePointerUp = () => setIsDragging(false);

  const handleRedlineExport = async () => {
    if (!imageSrc || findings.length === 0) return;
    setExporting(true);
    try {
      await exportRedlinePng({
        imageSrc,
        blueprintCode: blueprint.code,
        boardSide,
        findings,
        summary,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="relative flex h-[480px] flex-col overflow-hidden rounded-xl border border-[#1E2A42] bg-[#070B14] lg:h-[550px]">
      {/* Toolbar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#182338] bg-[#0B1221] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-0.5 font-mono text-[11px] font-bold text-[#7DD3FC]">
            {blueprint.code}
          </span>
          {blueprint.isRealHardware && (
            <span className="hidden shrink-0 rounded border border-[#76B900]/45 bg-[#76B900]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B4F53A] sm:inline">
              Real KiCad PCB
            </span>
          )}
          <span className="hidden truncate text-xs text-slate-300 xl:inline">
            {blueprint.title}
          </span>
          {isAuditing && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#76B900]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B4F53A]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#76B900]" />
              Auditing...
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasBothSides && (
            <div className="mr-1 flex items-center rounded-md border border-[#2B3D5E] bg-[#080E1A] p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => onChangeSide("top")}
                aria-pressed={boardSide === "top"}
                className={cn(
                  "rounded px-2 py-0.5 transition",
                  boardSide === "top"
                    ? "bg-[#38BDF8]/20 font-bold text-[#7DD3FC]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Top
              </button>
              <button
                type="button"
                onClick={() => onChangeSide("bottom")}
                aria-pressed={boardSide === "bottom"}
                className={cn(
                  "flex items-center gap-1 rounded px-2 py-0.5 transition",
                  boardSide === "bottom"
                    ? "bg-[#38BDF8]/20 font-bold text-[#7DD3FC]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Bottom
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowTiles((v) => !v)}
            aria-pressed={showTiles}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] transition",
              showTiles
                ? "border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#7DD3FC]"
                : "border-[#253552] bg-[#0E1729] text-slate-300 hover:text-white"
            )}
          >
            <Grid3x3 className="h-3 w-3" />
            Tiles
          </button>

          <button
            type="button"
            onClick={() => setShowFindings((v) => !v)}
            aria-pressed={showFindings}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] transition",
              showFindings
                ? "border-[#76B900]/60 bg-[#76B900]/15 text-[#B4F53A]"
                : "border-[#253552] bg-[#0E1729] text-slate-300 hover:text-white"
            )}
          >
            <Eye className="h-3 w-3" />
            Boxes ({visibleFindings.length})
          </button>

          {findings.length > 0 && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleRedlineExport()}
              className="inline-flex items-center gap-1 rounded-md border border-[#2B3D5E] bg-[#0E1729] px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-[#76B900] hover:text-white disabled:opacity-50"
            >
              <Download className="h-3 w-3 text-[#76B900]" />
              Redline PNG
            </button>
          )}

          <div className="mx-0.5 hidden h-4 w-px bg-[#22304B] sm:block" />

          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="rounded-md border border-[#253552] bg-[#0E1729] p-1 text-slate-300 hover:text-white"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="w-9 text-center font-mono text-[10px] text-slate-200">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
            className="rounded-md border border-[#253552] bg-[#0E1729] p-1 text-slate-300 hover:text-white"
          >
            <Plus className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label="Reset zoom and pan"
            onClick={handleReset}
            className="rounded-md border border-[#253552] bg-[#0E1729] p-1 text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Drafting Stage — inline-block wrapper keeps % bboxes locked to actual rendered image bounds */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={cn(
          "blueprint-dot-bg relative flex flex-1 items-center justify-center overflow-hidden p-6 select-none",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
      >
        <div
          className="relative inline-flex max-h-full max-w-full items-center justify-center transition-transform duration-100"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {imageSrc ? (
            <div className="relative inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageSrc}
                alt={`${blueprint.code} ${boardSide} view`}
                draggable={false}
                className="block max-h-[380px] w-auto max-w-full rounded-lg border border-[#2C3E60] shadow-[0_24px_60px_rgba(0,0,0,0.7)] lg:max-h-[430px]"
              />

              {/* Multi-scale Tile Grid Overlay */}
              {showTiles && tiles.length > 0 && boardSide === "top" && (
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
                            ? "border-[#38BDF8] bg-[#38BDF8]/10"
                            : "border-[#38BDF8]/40"
                        )}
                      >
                        <span className="absolute right-1.5 top-1.5 rounded bg-[#070B14]/90 px-1.5 py-0.5 font-mono text-[9px] text-[#7DD3FC]">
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
                  className="pointer-events-none absolute rounded-md border-2 border-[#38BDF8] bg-[#38BDF8]/14 shadow-[0_0_24px_rgba(56,189,248,0.45)]"
                />
              )}

              {/* Finding Bounding Boxes */}
              {showFindings &&
                visibleFindings.map((finding) => {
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
                        "absolute rounded-md border-2 text-left transition-all hover:z-20",
                        style.border,
                        style.bg,
                        isSelected
                          ? "z-30 ring-2 ring-white/90"
                          : "z-10 opacity-90 hover:opacity-100",
                        isSelected && finding.severity === "CRITICAL" && "bbox-active-critical"
                      )}
                      aria-label={`${finding.id} ${finding.severity}: ${finding.title}`}
                    >
                      <span
                        className={cn(
                          "absolute -top-[23px] left-0 inline-flex items-center whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold shadow-lg",
                          style.pin
                        )}
                      >
                        {finding.id} · {finding.severity}
                      </span>
                    </button>
                  );
                })}
            </div>
          ) : (
            <div className="flex h-64 w-96 items-center justify-center rounded-lg border border-dashed border-[#2A3B5C] font-mono text-xs text-slate-400">
              No image loaded
            </div>
          )}
        </div>
      </div>

      {/* Footer Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#182338] bg-[#0B1221] px-3.5 py-2 font-mono text-[11px] text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          {blueprint.boardDimensionsMm ? (
            <span>
              <strong className="text-white">
                {blueprint.boardDimensionsMm.width}×{blueprint.boardDimensionsMm.height} mm
              </strong>{" "}
              ({blueprint.boardDimensionsMm.areaMm2.toLocaleString()} mm² ·{" "}
              {blueprint.boardDimensionsMm.copperOz} oz Cu)
            </span>
          ) : (
            <span>
              Sheet: {blueprint.width}×{blueprint.height} px
            </span>
          )}
          {blueprint.drcSummary && (
            <span className="text-slate-400">
              KiCad DRC:{" "}
              <strong className="text-emerald-300">{blueprint.drcSummary.errors} errors</strong> ·{" "}
              <strong
                className={
                  blueprint.drcSummary.silkOverlaps > 0 ? "text-amber-300" : "text-emerald-300"
                }
              >
                {blueprint.drcSummary.silkOverlaps} silk overlap
              </strong>
            </span>
          )}
        </div>

        {hasBothSides && hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => onChangeSide(boardSide === "top" ? "bottom" : "top")}
            className="inline-flex items-center gap-1 rounded border border-[#38BDF8]/50 bg-[#38BDF8]/12 px-2 py-0.5 text-[10px] font-semibold text-[#7DD3FC] hover:bg-[#38BDF8]/20"
          >
            <FlipHorizontal2 className="h-3 w-3" />
            {hiddenCount} finding{hiddenCount > 1 ? "s" : ""} on{" "}
            {boardSide === "top" ? "Bottom" : "Top"}
          </button>
        )}
      </div>
    </div>
  );
}
