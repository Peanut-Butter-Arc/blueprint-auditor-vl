"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Cpu, Upload, X } from "lucide-react";
import type { BlueprintCase, KicadDrcSummary, KicadPcbSummary } from "@/lib/types";
import { parseKicadDrcJson, parseKicadPcb } from "@/lib/blueprint/kicadParser";
import { parseSimpleBomCsv } from "@/lib/utils";

interface CustomUploadModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitBlueprint: (bp: BlueprintCase, rawFiles?: { kicadPcbText?: string; drcJsonText?: string }) => void;
}

export function CustomUploadModal({ open, onClose, onSubmitBlueprint }: CustomUploadModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

  const [code, setCode] = useState("MY-PCB Rev A");
  const [title, setTitle] = useState("Custom Hardware Board");
  const [imageDataUrl, setImageDataUrl] = useState<string>("");
  const [svgContent, setSvgContent] = useState<string>("");
  const [imgName, setImgName] = useState<string>("");

  const [kicadPcbText, setKicadPcbText] = useState<string>("");
  const [kicadSummary, setKicadSummary] = useState<KicadPcbSummary | null>(null);
  const [drcJsonText, setDrcJsonText] = useState<string>("");
  const [drcSummary, setDrcSummary] = useState<KicadDrcSummary | null>(null);

  const [bomCsv, setBomCsv] = useState(
    "line_id,part_number,description,spec_rating,drawing_callout,qty,unit_cost_usd\nBOM-01,C14663,100nF MLCC Basic,0603 50V,C1-C6,6,0.01"
  );
  const [specMarkdown, setSpecMarkdown] = useState(
    "- **IPC-2221:** Verify power and motor copper traces against peak stall current (1 oz Cu, ΔT=10°C).\n- **BOM Reconciliation:** Match drawing designators 1:1 with BOM CSV quantities."
  );

  // Sync open prop with native modal <dialog> API
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgName(file.name);
    if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
      const reader = new FileReader();
      reader.onload = () => {
        setSvgContent(String(reader.result || ""));
        setImageDataUrl("");
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        setImageDataUrl(String(reader.result || ""));
        setSvgContent("");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleKicadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || "");
      setKicadPcbText(txt);
      try {
        setKicadSummary(parseKicadPcb(txt));
      } catch {
        setKicadSummary(null);
      }
    };
    reader.readAsText(file);
  };

  const handleDrcFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || "");
      setDrcJsonText(txt);
      try {
        setDrcSummary(parseKicadDrcJson(txt));
      } catch {
        setDrcSummary(null);
      }
    };
    reader.readAsText(file);
  };

  const handleBomFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBomCsv(String(reader.result || ""));
    reader.readAsText(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageDataUrl && !svgContent) return;

    const customBp: BlueprintCase = {
      id: `custom-${Date.now()}`,
      code: code.trim() || "CUSTOM-01",
      title: title.trim() || "Custom Hardware Board",
      discipline: "Custom",
      revision: "Custom",
      description: "Uploaded PCB / blueprint package with optional native KiCad metadata.",
      imageDataUrl: imageDataUrl || undefined,
      svgContent: svgContent || undefined,
      kicadSummary: kicadSummary || undefined,
      drcSummary: drcSummary || undefined,
      width: 1600,
      height: 1000,
      bomCsv,
      bomItems: parseSimpleBomCsv(bomCsv),
      specMarkdown,
      specClauses: specMarkdown
        .split(/\r?\n/)
        .filter((l) => l.trim().startsWith("-"))
        .map((l, i) => ({
          id: `RULE-${i + 1}`,
          standard: "Custom",
          title: `Requirement ${i + 1}`,
          requirement: l.replace(/^-+\s*/, "").trim(),
        })),
    };

    onSubmitBlueprint(customBp, {
      kicadPcbText: kicadPcbText || undefined,
      drcJsonText: drcJsonText || undefined,
    });
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="upload-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsideDialog(e)) {
          onClose();
        }
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-[#2A3F63] bg-[#0B1221] p-0 text-slate-100 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#182338] bg-[#0E1729] px-5 py-3.5">
        <h1 id="upload-dialog-title" className="flex items-center gap-2 text-sm font-bold text-white">
          <Upload className="h-4 w-4 text-[#38BDF8]" />
          Upload Your PCB / Blueprint
        </h1>
        <button
          type="button"
          aria-label="Close upload dialog"
          onClick={onClose}
          className="rounded-md p-1 text-slate-300 hover:bg-[#1A2945] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSave} className="max-h-[82vh] space-y-4 overflow-y-auto p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="upload-code" className="block font-mono text-[11px] uppercase text-slate-300">
              Board / Drawing Code
            </label>
            <input
              id="upload-code"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full rounded-lg border border-[#273A5C] bg-[#070B14] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="upload-title" className="block font-mono text-[11px] uppercase text-slate-300">
              Title
            </label>
            <input
              id="upload-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-[#273A5C] bg-[#070B14] px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        {/* Required Board Render */}
        <div className="space-y-1">
          <label htmlFor="upload-image" className="block font-mono text-[11px] uppercase text-slate-300">
            1. Board Render / Schematic (PNG, JPG, or SVG) *
          </label>
          <input
            id="upload-image"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
            onChange={handleImageFile}
            className="block w-full cursor-pointer rounded-lg border border-dashed border-[#2C446B] bg-[#070B14] px-3 py-3 font-mono text-xs text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-[#38BDF8]/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#7DD3FC]"
          />
          {imgName && (
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Loaded {imgName}
            </p>
          )}
        </div>

        {/* Optional Native KiCad Files */}
        <div className="rounded-xl border border-[#223452] bg-[#091120] p-3.5 space-y-3">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#B4F53A]">
            <Cpu className="h-3.5 w-3.5" />
            2. Optional Native KiCad Data (unlocks exact mm/mil trace physics!)
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="upload-kicad" className="block font-mono text-[10px] text-slate-300">
                .kicad_pcb (KiCad 8/10)
              </label>
              <input
                id="upload-kicad"
                type="file"
                accept=".kicad_pcb"
                onChange={handleKicadFile}
                className="block w-full rounded border border-[#253654] bg-[#070B14] px-2 py-1.5 font-mono text-[11px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-[#76B900]/20 file:px-2 file:py-0.5 file:text-[10px] file:text-[#B4F53A]"
              />
              {kicadSummary && (
                <p className="font-mono text-[10px] text-[#7DD3FC]">
                  {kicadSummary.segmentCount} segs · {kicadSummary.netCount} nets · min pwr{" "}
                  {kicadSummary.minPowerTraceMm ?? "—"} mm
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="upload-drc" className="block font-mono text-[10px] text-slate-300">
                DRC Report (*_drc.json)
              </label>
              <input
                id="upload-drc"
                type="file"
                accept=".json"
                onChange={handleDrcFile}
                className="block w-full rounded border border-[#253654] bg-[#070B14] px-2 py-1.5 font-mono text-[11px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-[#38BDF8]/20 file:px-2 file:py-0.5 file:text-[10px] file:text-[#7DD3FC]"
              />
              {drcSummary && (
                <p className="font-mono text-[10px] text-emerald-300">
                  {drcSummary.errors} errors · {drcSummary.unconnected} unconnected ·{" "}
                  {drcSummary.silkOverlaps} silk overlap
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label htmlFor="upload-bom" className="font-mono text-[11px] uppercase text-slate-300">
              3. BOM CSV
            </label>
            <label className="cursor-pointer font-mono text-[10px] text-[#7DD3FC] hover:underline">
              Load .csv file
              <input type="file" accept=".csv" onChange={handleBomFile} className="sr-only" />
            </label>
          </div>
          <textarea
            id="upload-bom"
            rows={3}
            value={bomCsv}
            onChange={(e) => setBomCsv(e.target.value)}
            className="w-full rounded-lg border border-[#273A5C] bg-[#070B14] p-2.5 font-mono text-[11px] text-slate-200"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="upload-spec" className="block font-mono text-[11px] uppercase text-slate-300">
            4. Design Rules (Markdown bullets)
          </label>
          <textarea
            id="upload-spec"
            rows={2}
            value={specMarkdown}
            onChange={(e) => setSpecMarkdown(e.target.value)}
            className="w-full rounded-lg border border-[#273A5C] bg-[#070B14] p-2.5 font-mono text-[11px] text-slate-200"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#182338] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#2A3F63] px-4 py-2 text-xs font-medium text-slate-200 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!imageDataUrl && !svgContent}
            className="rounded-lg bg-[#76B900] px-4 py-2 text-xs font-bold text-[#071002] transition hover:bg-[#88D200] disabled:opacity-40"
          >
            Load Board into Workbench
          </button>
        </div>
      </form>
    </dialog>
  );
}
