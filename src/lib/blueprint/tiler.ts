import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { BlueprintTile, NormalizedBBox, TilerBackend } from "@/lib/types";
import { parseDataUrl } from "@/lib/utils";

export interface TilingResult {
  overviewDataUrl: string;
  tiles: BlueprintTile[];
  widthPx: number;
  heightPx: number;
  backend: TilerBackend;
  gpuWorkerDevice?: string;
  tilingMs: number;
}

const GRID_COLS = 3;
const GRID_ROWS = 2;
const OVERLAP_RATIO = 0.08;

/** Compute a fast edge/ink gradient density score (0..100) from a cropped image buffer. */
async function computeEdgeDensityScore(tileBuffer: Buffer): Promise<number> {
  const { data, info } = await sharp(tileBuffer)
    .resize(160, 100, { fit: "inside" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  if (width < 3 || height < 3) return 0;

  let edgeSum = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const gx = Math.abs(data[idx + 1] - data[idx - 1]);
      const gy = Math.abs(data[idx + width] - data[idx - width]);
      edgeSum += gx + gy;
      count++;
    }
  }
  const meanGrad = count > 0 ? edgeSum / count : 0;
  return Math.min(100, Math.round(meanGrad * 3.8));
}

async function tryRemoteNebiusGpuWorker(
  sourceBuffer: Buffer,
  workerUrl: string
): Promise<TilingResult | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const cleanUrl = workerUrl.replace(/\/$/, "");
    const res = await fetch(`${cleanUrl}/tile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageBase64: sourceBuffer.toString("base64"),
        rows: GRID_ROWS,
        cols: GRID_COLS,
        overlap: OVERLAP_RATIO,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      overviewDataUrl: string;
      tiles: Array<{
        id: string;
        label: string;
        row: number;
        col: number;
        bboxNorm: NormalizedBBox;
        edgeDensityScore: number;
        dataUrl: string;
        widthPx: number;
        heightPx: number;
      }>;
      widthPx: number;
      heightPx: number;
      device?: string;
      tilingMs?: number;
    };

    return {
      overviewDataUrl: payload.overviewDataUrl,
      tiles: payload.tiles.map((t) => ({
        ...t,
        backend: "nebius-gpu-worker",
      })),
      widthPx: payload.widthPx,
      heightPx: payload.heightPx,
      backend: "nebius-gpu-worker",
      gpuWorkerDevice: payload.device || "NVIDIA GPU (Nebius AI Cloud)",
      tilingMs: payload.tilingMs ?? 0,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function readSafePublicBoard(publicPath: string): Promise<Buffer> {
  const normalized = publicPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized.startsWith("boards/") || normalized.includes("..")) {
    throw new Error(`Invalid board asset path: ${publicPath}`);
  }
  const fullPath = path.resolve(process.cwd(), "public", normalized);
  const boardsRoot = path.resolve(process.cwd(), "public", "boards");
  if (!fullPath.startsWith(boardsRoot)) {
    throw new Error(`Access outside public/boards is forbidden.`);
  }
  return fs.readFile(fullPath);
}

export async function generateBlueprintTiles(input: {
  svgContent?: string;
  imageDataUrl?: string;
  imagePublicPath?: string;
  preferRemoteWorker?: boolean;
}): Promise<TilingResult> {
  const t0 = performance.now();

  let rawBuffer: Buffer;
  if (input.imagePublicPath) {
    const fileBuf = await readSafePublicBoard(input.imagePublicPath);
    rawBuffer = await sharp(fileBuf)
      .resize(1600, 1200, { fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 6 })
      .toBuffer();
  } else if (input.svgContent) {
    rawBuffer = await sharp(Buffer.from(input.svgContent, "utf-8"), { density: 96 })
      .resize(1600, 1000, { fit: "contain", background: { r: 9, g: 17, b: 30, alpha: 1 } })
      .png({ compressionLevel: 6 })
      .toBuffer();
  } else if (input.imageDataUrl) {
    const parsed = parseDataUrl(input.imageDataUrl);
    rawBuffer = await sharp(parsed.buffer)
      .resize(1600, 1200, { fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 6 })
      .toBuffer();
  } else {
    throw new Error("Provide svgContent, imagePublicPath, or imageDataUrl to generate tiles.");
  }

  const workerUrl = process.env.NEBIUS_GPU_WORKER_URL?.trim();
  if (workerUrl && input.preferRemoteWorker !== false) {
    const remoteResult = await tryRemoteNebiusGpuWorker(rawBuffer, workerUrl);
    if (remoteResult) {
      return remoteResult;
    }
  }

  const metadata = await sharp(rawBuffer).metadata();
  const widthPx = metadata.width ?? 1600;
  const heightPx = metadata.height ?? 1000;

  const overviewBuffer = await sharp(rawBuffer)
    .resize(1024, 640, { fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 7 })
    .toBuffer();

  const overviewDataUrl = `data:image/png;base64,${overviewBuffer.toString("base64")}`;

  const cellW = 1 / GRID_COLS;
  const cellH = 1 / GRID_ROWS;
  const halfOverlapX = OVERLAP_RATIO * 0.5 * cellW;
  const halfOverlapY = OVERLAP_RATIO * 0.5 * cellH;

  const tiles: BlueprintTile[] = [];
  let idx = 1;

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const nx1 = Math.max(0, col * cellW - (col > 0 ? halfOverlapX : 0));
      const nx2 = Math.min(1, (col + 1) * cellW + (col < GRID_COLS - 1 ? halfOverlapX : 0));
      const ny1 = Math.max(0, row * cellH - (row > 0 ? halfOverlapY : 0));
      const ny2 = Math.min(1, (row + 1) * cellH + (row < GRID_ROWS - 1 ? halfOverlapY : 0));

      const left = Math.max(0, Math.floor(nx1 * widthPx));
      const top = Math.max(0, Math.floor(ny1 * heightPx));
      const w = Math.max(1, Math.min(widthPx - left, Math.ceil((nx2 - nx1) * widthPx)));
      const h = Math.max(1, Math.min(heightPx - top, Math.ceil((ny2 - ny1) * heightPx)));

      const tileBuffer = await sharp(rawBuffer)
        .extract({ left, top, width: w, height: h })
        .png({ compressionLevel: 7 })
        .toBuffer();

      const edgeDensityScore = await computeEdgeDensityScore(tileBuffer);

      tiles.push({
        id: `T${idx}`,
        label: `T${idx} (R${row + 1}C${col + 1})`,
        row,
        col,
        bboxNorm: [
          Number((left / widthPx).toFixed(4)),
          Number((top / heightPx).toFixed(4)),
          Number((w / widthPx).toFixed(4)),
          Number((h / heightPx).toFixed(4)),
        ],
        edgeDensityScore,
        dataUrl: `data:image/png;base64,${tileBuffer.toString("base64")}`,
        widthPx: w,
        heightPx: h,
        backend: "local-sharp-tiler",
      });
      idx++;
    }
  }

  return {
    overviewDataUrl,
    tiles,
    widthPx,
    heightPx,
    backend: "local-sharp-tiler",
    tilingMs: Math.round(performance.now() - t0),
  };
}
