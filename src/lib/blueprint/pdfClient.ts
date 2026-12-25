"use client";

/**
 * Client-side multi-page PDF renderer and text extractor powered by `pdfjs-dist`.
 * Runs 100% in the browser using `/pdf.worker.min.mjs` (zero server binaries, runs on Vercel).
 */

export interface LoadedPdfInfo {
  fileName: string;
  numPages: number;
  renderPageToPng: (pageNumber: number, targetMaxWidth?: number) => Promise<{
    dataUrl: string;
    width: number;
    height: number;
  }>;
  extractText: (maxPages?: number) => Promise<{
    rawText: string;
    extractedMarkdownBullets: string;
    pagesScanned: number;
  }>;
}

async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjs;
}

export function extractEngineeringBulletsFromPdfText(
  rawText: string,
  fileName: string
): string {
  const normalized = rawText
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n");

  const rawLines = normalized
    .split(/\n|(?<=[.;])\s+(?=[A-Z0-9])/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 16 && l.length <= 260);

  const specRegex =
    /\b(IPC[-\s]?\d+|NEC|IEC|ANSI|ASCE|NFPA|IBC|ISO|mil\b|mm\b|AWG|oz\b|Cu\b|ΔT|temp|thermal|ampacity|current|stall|voltage|derat|clearance|creepage|ESR|MLCC|capacitor|resistor|MOSFET|buck|LDO|max\b|min\b|rating|V_?in|V_?out|I_?max|A\b|V\b|W\b|kN\/m|°C|ohm|Ω)\b/i;

  const picked: string[] = [];
  const seen = new Set<string>();
  for (const line of rawLines) {
    if (!specRegex.test(line)) continue;
    const clean = line.replace(/^[-•*·\d.)\s]+/, "").trim();
    const key = clean.toLowerCase().slice(0, 60);
    if (seen.has(key) || clean.length < 14) continue;
    seen.add(key);
    picked.push(`- **PDF Spec (${fileName}):** ${clean}`);
    if (picked.length >= 12) break;
  }

  if (picked.length === 0) {
    const fallback = rawLines.slice(0, 6).map((l) => `- **PDF Extract (${fileName}):** ${l}`);
    return fallback.length > 0
      ? fallback.join("\n")
      : `- **PDF Loaded (${fileName}):** Uploaded PDF contained raster-only pages (no selectable text layer).`;
  }

  return picked.join("\n");
}

export async function loadPdfFile(file: File): Promise<LoadedPdfInfo> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;

  return {
    fileName: file.name,
    numPages: pdf.numPages,
    async renderPageToPng(pageNumber: number, targetMaxWidth = 1800) {
      const clamped = Math.max(1, Math.min(pdf.numPages, Math.floor(pageNumber)));
      const page = await pdf.getPage(clamped);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.max(
        1.2,
        Math.min(3.0, targetMaxWidth / Math.max(1, baseViewport.width))
      );
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable for PDF rendering.");

      // Fill clean white background for schematics/drawings before rendering PDF content
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      const dataUrl = canvas.toDataURL("image/png");
      return {
        dataUrl,
        width: canvas.width,
        height: canvas.height,
      };
    },
    async extractText(maxPages = 15) {
      const limit = Math.min(pdf.numPages, maxPages);
      const chunks: string[] = [];
      for (let p = 1; p <= limit; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (pageText) {
          chunks.push(`[Page ${p}] ${pageText}`);
        }
      }
      const rawText = chunks.join("\n");
      return {
        rawText,
        extractedMarkdownBullets: extractEngineeringBulletsFromPdfText(rawText, file.name),
        pagesScanned: limit,
      };
    },
  };
}
