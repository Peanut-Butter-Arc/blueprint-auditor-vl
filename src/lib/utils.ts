import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatUsd(amount: number, decimals = 4): string {
  if (amount === 0) return "$0.00";
  if (amount >= 1) return `$${amount.toFixed(2)}`;
  if (amount >= 0.01) return `$${amount.toFixed(3)}`;
  return `$${amount.toFixed(decimals)}`;
}

export function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function parseDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid data URL format; expected base64-encoded image.");
  }
  return {
    mimeType: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}

export function extractJsonBlock<T>(raw: string): T | null {
  const trimmed = raw.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const startObj = candidate.indexOf("{");
    const endObj = candidate.lastIndexOf("}");
    if (startObj !== -1 && endObj > startObj) {
      try {
        return JSON.parse(candidate.slice(startObj, endObj + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function parseSimpleBomCsv(csv: string): Array<{
  lineId: string;
  partNumber: string;
  description: string;
  specRating: string;
  drawingCallout: string;
  qty: number;
  unitCostUsd: number;
}> {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const startIdx = lines[0].toLowerCase().includes("part") || lines[0].toLowerCase().includes("line_id") ? 1 : 0;
  return lines.slice(startIdx).map((line, i) => {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    return {
      lineId: cols[0] || `BOM-${String(i + 1).padStart(2, "0")}`,
      partNumber: cols[1] || `PART-${i + 1}`,
      description: cols[2] || "Component",
      specRating: cols[3] || "Per drawing",
      drawingCallout: cols[4] || "-",
      qty: Number.isFinite(Number(cols[5])) ? Number(cols[5]) : 1,
      unitCostUsd: Number.isFinite(Number(cols[6])) ? Number(cols[6]) : 0,
    };
  });
}
