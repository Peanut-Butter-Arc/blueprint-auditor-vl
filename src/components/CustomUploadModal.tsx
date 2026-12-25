"use client";

import { useState } from "react";
import { Upload, X } from "lucide-react";
import type { BlueprintCase } from "@/lib/types";
import { parseSimpleBomCsv } from "@/lib/utils";

interface CustomUploadModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitBlueprint: (bp: BlueprintCase) => void;
}

export function CustomUploadModal({ open, onClose, onSubmitBlueprint }: CustomUploadModalProps) {
  const [code, setCode] = useState("CUSTOM-01 Rev A");
  const [title, setTitle] = useState("Custom Engineering Sheet");
  const [imageDataUrl, setImageDataUrl] = useState<string>("");
  const [svgContent, setSvgContent] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [bomCsv, setBomCsv] = useState(
    "line_id,part_number,description,spec_rating,drawing_callout,qty,unit_cost_usd\nBOM-01,PART-100,Sample Component,480V 30A,U1,1,125.00"
  );
  const [specMarkdown, setSpecMarkdown] = useState(
    "- **Rule 1:** Verify component ratings and clearances against drawing labels.\n- **Rule 2:** Reconcile drawn part count 1:1 with BOM quantities."
  );

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageDataUrl && !svgContent) return;

    const customBp: BlueprintCase = {
      id: `custom-${Date.now()}`,
      code: code.trim() || "CUSTOM-01",
      title: title.trim() || "Custom Blueprint",
      discipline: "Custom",
      revision: "Custom",
      description: "Uploaded custom schematic / blueprint package.",
      imageDataUrl: imageDataUrl || undefined,
      svgContent: svgContent || undefined,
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

    onSubmitBlueprint(customBp);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-[#243757] bg-[#0B1221] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Upload className="h-4 w-4 text-[#38BDF8]" />
            Upload Custom Blueprint Package
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-[#17233B] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-mono text-[10px] uppercase text-slate-400">Drawing Code</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-md border border-[#243757] bg-[#070B14] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#38BDF8]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono text-[10px] uppercase text-slate-400">Blueprint Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-md border border-[#243757] bg-[#070B14] px-3 py-2 text-xs text-white outline-none focus:border-[#38BDF8]"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-mono text-[10px] uppercase text-slate-400">
              Blueprint File (PNG, JPG, or SVG)
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
              onChange={handleFileChange}
              className="block w-full cursor-pointer rounded-md border border-dashed border-[#2C4268] bg-[#070B14] px-3 py-3 font-mono text-xs text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-[#38BDF8]/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#7DD3FC]"
            />
            {fileName && (
              <p className="font-mono text-[10px] text-emerald-400">Loaded: {fileName}</p>
            )}
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono text-[10px] uppercase text-slate-400">BOM CSV</span>
            <textarea
              rows={4}
              value={bomCsv}
              onChange={(e) => setBomCsv(e.target.value)}
              className="w-full rounded-md border border-[#243757] bg-[#070B14] p-2.5 font-mono text-[11px] text-slate-200 outline-none focus:border-[#38BDF8]"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono text-[10px] uppercase text-slate-400">
              Regulatory Spec Rules (Markdown bullets)
            </span>
            <textarea
              rows={3}
              value={specMarkdown}
              onChange={(e) => setSpecMarkdown(e.target.value)}
              className="w-full rounded-md border border-[#243757] bg-[#070B14] p-2.5 font-mono text-[11px] text-slate-200 outline-none focus:border-[#38BDF8]"
            />
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-[#182338] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#243757] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!imageDataUrl && !svgContent}
              className="rounded-md bg-[#76B900] px-4 py-1.5 text-xs font-bold text-[#071002] transition hover:bg-[#88D200] disabled:opacity-40"
            >
              Load into Workbench
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
