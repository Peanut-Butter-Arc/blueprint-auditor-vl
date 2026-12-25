"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import type {
  BlueprintCase,
  BoardDimensionsMm,
  KicadDrcSummary,
  KicadPcbSummary,
} from "@/lib/types";
import { parseKicadDrcJson, parseKicadPcb } from "@/lib/blueprint/kicadParser";
import { renderKicadPcbToSvg } from "@/lib/blueprint/kicadRenderer";
import { loadPdfFile, type LoadedPdfInfo } from "@/lib/blueprint/pdfClient";
import { cn, parseSimpleBomCsv } from "@/lib/utils";

interface CustomUploadModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitBlueprint: (
    bp: BlueprintCase,
    rawFiles?: { kicadPcbText?: string; drcJsonText?: string }
  ) => void;
}

export function CustomUploadModal({ open, onClose, onSubmitBlueprint }: CustomUploadModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

  const [code, setCode] = useState("MY-PCB Rev A");
  const [title, setTitle] = useState("Custom Hardware Board");
  const [imageDataUrl, setImageDataUrl] = useState<string>("");
  const [svgContent, setSvgContent] = useState<string>("");
  const [bottomSvgContent, setBottomSvgContent] = useState<string>("");
  const [imgDims, setImgDims] = useState<{ w: number; h: number }>({ w: 1600, h: 1000 });
  const [boardDimsMm, setBoardDimsMm] = useState<BoardDimensionsMm | undefined>(undefined);
  const [sourceSummary, setSourceSummary] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);

  // Native KiCad state (works 100% standalone with ZERO PNG needed!)
  const [kicadPcbText, setKicadPcbText] = useState<string>("");
  const [kicadSummary, setKicadSummary] = useState<KicadPcbSummary | null>(null);
  const [drcJsonText, setDrcJsonText] = useState<string>("");
  const [drcSummary, setDrcSummary] = useState<KicadDrcSummary | null>(null);

  // Browser multi-page PDF schematic state
  const [pdfDoc, setPdfDoc] = useState<LoadedPdfInfo | null>(null);
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [pdfBusy, setPdfBusy] = useState<boolean>(false);

  // Datasheet / Spec PDF text extractor state
  const [specPdfStatus, setSpecPdfStatus] = useState<string>("");
  const [formError, setFormError] = useState<string>("");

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

  const renderPdfPage = async (doc: LoadedPdfInfo, pageNum: number) => {
    setPdfBusy(true);
    setFormError("");
    try {
      const rendered = await doc.renderPageToPng(pageNum, 1800);
      setImageDataUrl(rendered.dataUrl);
      setSvgContent("");
      setBottomSvgContent("");
      setImgDims({ w: rendered.width, h: rendered.height });
      setSourceSummary(
        `PDF "${doc.fileName}" — Page ${pageNum}/${doc.numPages} (${rendered.width}×${rendered.height} px)`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not render PDF page.");
    } finally {
      setPdfBusy(false);
    }
  };

  const ingestKicadPcbText = (txt: string, fileName: string) => {
    setFormError("");
    try {
      const derivedCode = fileName
        .replace(/\.kicad_pcb$/i, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .toUpperCase()
        .slice(0, 32);
      const effectiveCode = code === "MY-PCB Rev A" && derivedCode ? derivedCode : code;
      if (code === "MY-PCB Rev A" && derivedCode) {
        setCode(derivedCode);
        setTitle(`${derivedCode} (Native KiCad PCB)`);
      }

      const summary = parseKicadPcb(txt);
      const rendered = renderKicadPcbToSvg(txt, effectiveCode || "CUSTOM-PCB");
      setKicadPcbText(txt);
      setKicadSummary(summary);
      setBoardDimsMm(rendered.boardDimensionsMm);

      // Auto-populate SVG directly from .kicad_pcb (no PNG required!)
      if (!imageDataUrl) {
        setSvgContent(rendered.svgContent);
        setBottomSvgContent(rendered.bottomSvgContent);
        setImgDims({ w: rendered.width, h: rendered.height });
        setSourceSummary(
          `Auto-rendered SVG from ${fileName} (${rendered.boardDimensionsMm.width}×${rendered.boardDimensionsMm.height} mm · ${summary.segmentCount} segs · ${summary.netCount} nets)`
        );
      }
    } catch (err) {
      setKicadSummary(null);
      setFormError(err instanceof Error ? err.message : "Failed to parse .kicad_pcb file.");
    }
  };

  const ingestPrimaryFile = async (file: File) => {
    setFormError("");
    const lower = file.name.toLowerCase();

    if (lower.endsWith(".kicad_pcb")) {
      const txt = await file.text();
      setPdfDoc(null);
      setImageDataUrl("");
      ingestKicadPcbText(txt, file.name);
      return;
    }

    if (lower.endsWith(".json")) {
      const txt = await file.text();
      setDrcJsonText(txt);
      try {
        setDrcSummary(parseKicadDrcJson(txt));
      } catch {
        setFormError("Uploaded JSON is not a valid KiCad DRC report.");
      }
      return;
    }

    if (lower.endsWith(".csv")) {
      setBomCsv(await file.text());
      return;
    }

    if (lower.endsWith(".pdf") || file.type === "application/pdf") {
      setPdfBusy(true);
      try {
        const doc = await loadPdfFile(file);
        setPdfDoc(doc);
        setPdfPage(1);
        const derived = file.name.replace(/\.pdf$/i, "").slice(0, 32).toUpperCase();
        if (code === "MY-PCB Rev A" && derived) {
          setCode(derived);
          setTitle(`${file.name} (PDF Schematic)`);
        }
        await renderPdfPage(doc, 1);
        // Also extract embedded spec text if any!
        const extracted = await doc.extractText(6);
        if (extracted.rawText.length > 80) {
          setSpecPdfStatus(
            `Auto-extracted text from ${extracted.pagesScanned} PDF page(s) into Design Rules.`
          );
          setSpecMarkdown((prev) =>
            prev.includes(file.name)
              ? prev
              : `${prev}\n${extracted.extractedMarkdownBullets}`
          );
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : "Could not read PDF file.");
      } finally {
        setPdfBusy(false);
      }
      return;
    }

    if (file.type === "image/svg+xml" || lower.endsWith(".svg")) {
      const txt = await file.text();
      setPdfDoc(null);
      setSvgContent(txt);
      setBottomSvgContent("");
      setImageDataUrl("");
      setSourceSummary(`SVG "${file.name}" loaded`);
      return;
    }

    // PNG / JPG / WebP
    const reader = new FileReader();
    reader.onload = () => {
      setPdfDoc(null);
      setImageDataUrl(String(reader.result || ""));
      setSvgContent("");
      setBottomSvgContent("");
      setSourceSummary(`Image "${file.name}" loaded`);
    };
    reader.readAsDataURL(file);
  };

  const handlePrimaryInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    void (async () => {
      for (const file of Array.from(files)) {
        await ingestPrimaryFile(file);
      }
    })();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    void (async () => {
      for (const file of Array.from(files)) {
        await ingestPrimaryFile(file);
      }
    })();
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
        setFormError("");
      } catch {
        setDrcSummary(null);
        setFormError("Could not parse DRC JSON.");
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

  const handleSpecPdfFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfBusy(true);
    setSpecPdfStatus("Extracting datasheet / spec rules in browser...");
    try {
      const doc = await loadPdfFile(file);
      const { extractedMarkdownBullets, pagesScanned } = await doc.extractText(15);
      setSpecMarkdown((prev) => `${prev.trim()}\n${extractedMarkdownBullets}`.trim());
      setSpecPdfStatus(
        `Extracted engineering rules from ${pagesScanned} page(s) of ${file.name}.`
      );
    } catch (err) {
      setSpecPdfStatus(
        `PDF extract failed: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const hasRenderableBoard = Boolean(imageDataUrl || svgContent);
  const previewSrc = imageDataUrl
    ? imageDataUrl
    : svgContent
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgContent)}`
      : "";

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasRenderableBoard) {
      setFormError(
        "Drop or choose a .kicad_pcb file, a multi-page .pdf schematic, or a PNG/JPG/SVG image first."
      );
      return;
    }

    const customBp: BlueprintCase = {
      id: `custom-${Date.now()}`,
      code: code.trim() || "CUSTOM-01",
      title: title.trim() || "Custom Hardware Board",
      discipline: "Custom",
      revision: "Custom",
      isRealHardware: Boolean(kicadPcbText),
      description: kicadPcbText
        ? "Uploaded native .kicad_pcb auto-rendered to vector SVG with instant deterministic IPC-2221 + DRC + BOM auditing."
        : "Uploaded engineering blueprint / PDF schematic audit package.",
      imageDataUrl: imageDataUrl || undefined,
      svgContent: svgContent || undefined,
      bottomSvgContent: bottomSvgContent || undefined,
      boardDimensionsMm: boardDimsMm,
      kicadSummary: kicadSummary || undefined,
      drcSummary: drcSummary || undefined,
      width: imgDims.w,
      height: imgDims.h,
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
        <h2 id="upload-dialog-title" className="flex items-center gap-2 text-sm font-bold text-white">
          <Upload className="h-4 w-4 text-[#38BDF8]" />
          Upload .kicad_pcb, PDF Schematic, or Blueprint
        </h2>
        <button
          type="button"
          aria-label="Close upload dialog"
          onClick={onClose}
          className="rounded-md p-1 text-slate-300 hover:bg-[#1A2945] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSave} className="max-h-[84vh] space-y-4 overflow-y-auto p-5">
        <div aria-live="polite" className="sr-only">
          {formError || sourceSummary}
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/50 bg-rose-950/50 px-3 py-2 font-mono text-xs text-rose-100"
          >
            {formError}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="upload-code"
              className="block font-mono text-[11px] uppercase text-slate-300"
            >
              Board / Drawing Code
            </label>
            <input
              id="upload-code"
              name="boardCode"
              autoFocus
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full rounded-lg border border-[#273A5C] bg-[#070B14] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="upload-title"
              className="block font-mono text-[11px] uppercase text-slate-300"
            >
              Title
            </label>
            <input
              id="upload-title"
              name="boardTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-[#273A5C] bg-[#070B14] px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        {/* Universal Dropzone: .kicad_pcb ALONE (zero PNG needed!), multi-page PDF, or PNG/SVG */}
        <div className="space-y-2">
          <label
            htmlFor="upload-primary"
            className="block font-mono text-[11px] uppercase text-slate-300"
          >
            1. Drop .kicad_pcb (standalone!), PDF Schematic, or PNG/SVG *
          </label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "rounded-xl border-2 border-dashed p-4 transition",
              isDragging
                ? "border-[#76B900] bg-[#76B900]/10"
                : "border-[#2C446B] bg-[#070B14] hover:border-[#38BDF8]/70"
            )}
          >
            <input
              id="upload-primary"
              name="primaryFile"
              type="file"
              multiple
              accept=".kicad_pcb,.pdf,.png,.jpg,.jpeg,.webp,.svg,.csv,.json,application/pdf,image/*"
              onChange={handlePrimaryInput}
              className="block w-full cursor-pointer font-mono text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-[#76B900]/25 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#B4F53A]"
            />
            <p className="mt-2 font-mono text-[10px] text-slate-400">
              Drag &amp; drop a <strong className="text-[#B4F53A]">.kicad_pcb</strong> by itself —
              no PNG required! Auto-renders copper tracks, pads &amp; Edge.Cuts to SVG and runs
              real IPC-2221 auditing instantly (even in Demo mode). Also supports multi-page{" "}
              <strong className="text-[#7DD3FC]">.pdf</strong> schematics.
            </p>
          </div>

          {/* Multi-page PDF Picker */}
          {pdfDoc && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#0A182E] px-3 py-2 font-mono text-[11px]">
              <span className="flex items-center gap-1.5 text-[#7DD3FC]">
                <FileText className="h-3.5 w-3.5" />
                {pdfDoc.fileName} · Page {pdfPage} of {pdfDoc.numPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pdfBusy || pdfPage <= 1}
                  onClick={() => {
                    const next = Math.max(1, pdfPage - 1);
                    setPdfPage(next);
                    void renderPdfPage(pdfDoc, next);
                  }}
                  className="inline-flex items-center gap-0.5 rounded border border-[#2C446B] bg-[#0E182B] px-2 py-1 text-[10px] text-slate-200 hover:border-[#38BDF8] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3 w-3" /> Prev
                </button>
                <button
                  type="button"
                  disabled={pdfBusy || pdfPage >= pdfDoc.numPages}
                  onClick={() => {
                    const next = Math.min(pdfDoc.numPages, pdfPage + 1);
                    setPdfPage(next);
                    void renderPdfPage(pdfDoc, next);
                  }}
                  className="inline-flex items-center gap-0.5 rounded border border-[#2C446B] bg-[#0E182B] px-2 py-1 text-[10px] text-slate-200 hover:border-[#38BDF8] disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          {pdfBusy && (
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-[#7DD3FC]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing PDF in browser...
            </p>
          )}

          {sourceSummary && (
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{sourceSummary}</span>
            </p>
          )}

          {/* Instant Live Preview (auto-rendered KiCad SVG or PDF page) */}
          {previewSrc && (
            <div className="overflow-hidden rounded-lg border border-[#223452] bg-[#050912] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewSrc}
                alt="Uploaded board preview"
                className="mx-auto max-h-40 w-auto rounded object-contain"
              />
            </div>
          )}
        </div>

        {/* Optional Companion DRC & Extra KiCad Stats */}
        <div className="space-y-2.5 rounded-xl border border-[#223452] bg-[#091120] p-3.5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#B4F53A]">
            <Cpu className="h-3.5 w-3.5" />
            2. Optional KiCad DRC Report (*_drc.json)
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="upload-drc" className="block font-mono text-[10px] text-slate-300">
                Upload KiCad DRC JSON
              </label>
              <input
                id="upload-drc"
                name="drcFile"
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

            <div className="flex flex-col justify-center rounded-lg border border-[#1B2B47] bg-[#070C17] px-3 py-2 font-mono text-[10px] text-slate-300">
              {kicadSummary ? (
                <>
                  <span className="font-bold text-[#B4F53A]">
                    Native KiCad v{kicadSummary.formatVersion} Ready
                  </span>
                  <span>
                    {kicadSummary.segmentCount} segs · {kicadSummary.viaCount} vias ·{" "}
                    {kicadSummary.netCount} nets
                  </span>
                  <span className="text-[#7DD3FC]">
                    Min power width: {kicadSummary.minPowerTraceMm ?? "—"} mm
                  </span>
                </>
              ) : (
                <span className="text-slate-400">
                  Drop a <code className="text-slate-200">.kicad_pcb</code> above to unlock live
                  vector rendering + instant deterministic IPC-2221 auditing without needing a PNG!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* BOM CSV */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label htmlFor="upload-bom" className="font-mono text-[11px] uppercase text-slate-300">
              3. BOM CSV (Optional)
            </label>
            <label className="cursor-pointer font-mono text-[10px] text-[#7DD3FC] hover:underline">
              Load .csv file
              <input type="file" accept=".csv" onChange={handleBomFile} className="sr-only" />
            </label>
          </div>
          <textarea
            id="upload-bom"
            name="bomCsv"
            rows={3}
            value={bomCsv}
            onChange={(e) => setBomCsv(e.target.value)}
            className="w-full rounded-lg border border-[#273A5C] bg-[#070B14] p-2.5 font-mono text-[11px] text-slate-200"
          />
        </div>

        {/* Design Rules + Datasheet PDF Text Extractor */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="upload-spec" className="font-mono text-[11px] uppercase text-slate-300">
              4. Design Rules / Datasheet Specs
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#7DD3FC] hover:bg-[#38BDF8]/20">
              <FileText className="h-3 w-3" />
              Extract from Datasheet / Spec PDF
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => void handleSpecPdfFile(e)}
                className="sr-only"
              />
            </label>
          </div>
          {specPdfStatus && (
            <p className="font-mono text-[10px] text-emerald-300">{specPdfStatus}</p>
          )}
          <textarea
            id="upload-spec"
            name="specMarkdown"
            rows={3}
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
            disabled={pdfBusy}
            className="rounded-lg bg-[#76B900] px-4 py-2 text-xs font-bold text-[#071002] transition hover:bg-[#88D200] disabled:opacity-40"
          >
            Load Board into Workbench
          </button>
        </div>
      </form>
    </dialog>
  );
}
