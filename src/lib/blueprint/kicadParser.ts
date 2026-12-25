import type {
  BoardDimensionsMm,
  KicadDrcSummary,
  KicadFootprintRef,
  KicadNetTrackStats,
  KicadPcbSummary,
} from "@/lib/types";
import { findChild, findChildren, isList, numAt, parseSExpr, strAt, tagOf } from "./sexpr";

const MM_TO_MIL = 39.37007874;

export const POWER_NET_REGEX =
  /^(BAT\+|BAT_?\+|VBAT[_A-Z0-9]*|VIN[_A-Z0-9]*|VBUS[_A-Z0-9]*|VSYS[_A-Z0-9]*|VCC[_A-Z0-9]*|VDD[_A-Z0-9]*|VM[_A-Z0-9]*|VPWR[_A-Z0-9]*|\+?5V[_A-Z0-9]*|\+?12V[_A-Z0-9]*|\+?24V[_A-Z0-9]*|\+?3V3[_A-Z0-9]*|\+?3\.3V[_A-Z0-9]*|PWR[_A-Z0-9]*|POWER[_A-Z0-9]*|V_IN|V_OUT|VOUT[_A-Z0-9]*|M_[A-Z0-9]+|MOT[A-Z0-9_]*|MOTOR[_A-Z0-9]*|PHASE[_A-Z0-9]*|OUT[AB][12]?)/i;

export const SENSE_OR_CTRL_SUFFIX_REGEX =
  /(_ADC|_SENSE|_MON|_FB|_EN|_PG|_LED|_STAT|_DIV|_SNS|_FAULT|_GATE|_DET)$/i;

export const MOTOR_NET_REGEX = /^(M_[A-Z0-9]+|MOT[A-Z0-9_]*|MOTOR[_A-Z0-9]*|PHASE[_A-Z0-9]*|OUT[AB][12]?)/i;

export function isPowerOrMotorNet(netName: string): boolean {
  if (!netName || SENSE_OR_CTRL_SUFFIX_REGEX.test(netName)) return false;
  return POWER_NET_REGEX.test(netName);
}

export interface MmBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface KicadSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  layer: string;
  net: string;
}

export interface KicadArc {
  x1: number;
  y1: number;
  xm: number;
  ym: number;
  x2: number;
  y2: number;
  width: number;
  layer: string;
  net: string;
}

export interface KicadVia {
  x: number;
  y: number;
  size: number;
  drill: number;
  net: string;
}

export interface KicadPad {
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
  kind: string;
  shape: string;
  drill: number;
  layers: string[];
  net: string;
  ref: string;
}

export type KicadGraphicItem =
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; width: number; layer: string }
  | { kind: "rect"; x1: number; y1: number; x2: number; y2: number; width: number; layer: string }
  | {
      kind: "arc";
      x1: number;
      y1: number;
      xm: number;
      ym: number;
      x2: number;
      y2: number;
      width: number;
      layer: string;
    }
  | { kind: "circle"; cx: number; cy: number; r: number; width: number; layer: string }
  | { kind: "poly"; pts: Array<[number, number]>; width: number; layer: string };

export interface KicadNetGeoStats extends KicadNetTrackStats {
  layers: string[];
  allBounds: MmBounds;
  narrowBounds: MmBounds;
}

export interface KicadBoardGeometry {
  formatVersion: string;
  title: string;
  rev: string;
  boardBounds: MmBounds;
  boardDimensionsMm: BoardDimensionsMm;
  netCount: number;
  segments: KicadSegment[];
  arcs: KicadArc[];
  vias: KicadVia[];
  pads: KicadPad[];
  edgeCuts: KicadGraphicItem[];
  silkItems: KicadGraphicItem[];
  footprints: KicadFootprintRef[];
  netStats: Record<string, KicadNetGeoStats>;
  minPowerTraceMm: number | null;
}

function emptyBounds(): MmBounds {
  return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
}

function expandBounds(b: MmBounds, x: number, y: number, pad = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  if (x - pad < b.minX) b.minX = x - pad;
  if (y - pad < b.minY) b.minY = y - pad;
  if (x + pad > b.maxX) b.maxX = x + pad;
  if (y + pad > b.maxY) b.maxY = y + pad;
}

function hasValidBounds(b: MmBounds): boolean {
  return Number.isFinite(b.minX) && Number.isFinite(b.maxX) && b.maxX > b.minX && b.maxY > b.minY;
}

function rotPt(lx: number, ly: number, deg: number): [number, number] {
  if (!deg) return [lx, ly];
  const a = (deg * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return [lx * ca + ly * sa, -lx * sa + ly * ca];
}

function extractGraphicItem(
  node: ReturnType<typeof parseSExpr>[number],
  fx = 0,
  fy = 0,
  frot = 0
): KicadGraphicItem | null {
  if (!isList(node)) return null;
  const tag = tagOf(node);
  const layer = strAt(findChild(node, "layer"), 1);
  const strokeNode = findChild(node, "stroke");
  const width = strokeNode
    ? numAt(findChild(strokeNode, "width"), 1, 0.12)
    : numAt(findChild(node, "width"), 1, 0.12);

  const tx = (lx: number, ly: number): [number, number] => {
    const [rx, ry] = rotPt(lx, ly, frot);
    return [fx + rx, fy + ry];
  };

  if (tag === "gr_line" || tag === "fp_line") {
    const s = findChild(node, "start");
    const e = findChild(node, "end");
    if (!s || !e) return null;
    const [x1, y1] = tx(numAt(s, 1), numAt(s, 2));
    const [x2, y2] = tx(numAt(e, 1), numAt(e, 2));
    return { kind: "line", x1, y1, x2, y2, width, layer };
  }

  if (tag === "gr_rect" || tag === "fp_rect") {
    const s = findChild(node, "start");
    const e = findChild(node, "end");
    if (!s || !e) return null;
    const lx1 = numAt(s, 1);
    const ly1 = numAt(s, 2);
    const lx2 = numAt(e, 1);
    const ly2 = numAt(e, 2);
    if (Math.abs(frot % 90) > 1e-3) {
      const pts: Array<[number, number]> = [
        tx(lx1, ly1),
        tx(lx2, ly1),
        tx(lx2, ly2),
        tx(lx1, ly2),
      ];
      return { kind: "poly", pts, width, layer };
    }
    const [x1, y1] = tx(lx1, ly1);
    const [x2, y2] = tx(lx2, ly2);
    return {
      kind: "rect",
      x1: Math.min(x1, x2),
      y1: Math.min(y1, y2),
      x2: Math.max(x1, x2),
      y2: Math.max(y1, y2),
      width,
      layer,
    };
  }

  if (tag === "gr_arc" || tag === "fp_arc") {
    const s = findChild(node, "start");
    const m = findChild(node, "mid");
    const e = findChild(node, "end");
    if (!s || !m || !e) return null;
    const [x1, y1] = tx(numAt(s, 1), numAt(s, 2));
    const [xm, ym] = tx(numAt(m, 1), numAt(m, 2));
    const [x2, y2] = tx(numAt(e, 1), numAt(e, 2));
    return { kind: "arc", x1, y1, xm, ym, x2, y2, width, layer };
  }

  if (tag === "gr_circle" || tag === "fp_circle") {
    const c = findChild(node, "center");
    const e = findChild(node, "end");
    if (!c || !e) return null;
    const [cx, cy] = tx(numAt(c, 1), numAt(c, 2));
    const [ex, ey] = tx(numAt(e, 1), numAt(e, 2));
    const r = Math.hypot(ex - cx, ey - cy);
    return { kind: "circle", cx, cy, r, width, layer };
  }

  if (tag === "gr_poly" || tag === "fp_poly") {
    const ptsNode = findChild(node, "pts");
    if (!ptsNode) return null;
    const pts: Array<[number, number]> = [];
    for (const xy of findChildren(ptsNode, "xy")) {
      pts.push(tx(numAt(xy, 1), numAt(xy, 2)));
    }
    if (pts.length < 2) return null;
    return { kind: "poly", pts, width, layer };
  }

  return null;
}

function expandFromGraphic(b: MmBounds, g: KicadGraphicItem) {
  if (g.kind === "line" || g.kind === "rect") {
    expandBounds(b, g.x1, g.y1);
    expandBounds(b, g.x2, g.y2);
  } else if (g.kind === "arc") {
    expandBounds(b, g.x1, g.y1);
    expandBounds(b, g.xm, g.ym);
    expandBounds(b, g.x2, g.y2);
  } else if (g.kind === "circle") {
    expandBounds(b, g.cx, g.cy, g.r);
  } else if (g.kind === "poly") {
    for (const [x, y] of g.pts) expandBounds(b, x, y);
  }
}

/**
 * Pure-TS full geometry & electrical net extractor for KiCad 6/7/8/9/10 `.kicad_pcb` files.
 */
export function parseKicadGeometry(content: string): KicadBoardGeometry {
  const ast = parseSExpr(content);
  const pcb = ast.find((n) => isList(n) && tagOf(n) === "kicad_pcb") as
    | ReturnType<typeof parseSExpr>
    | undefined;

  if (!pcb || !isList(pcb)) {
    throw new Error("Invalid .kicad_pcb file: missing (kicad_pcb ...) root S-expression.");
  }

  const formatVersion = strAt(findChild(pcb, "version"), 1, "unknown");
  const titleBlock = findChild(pcb, "title_block");
  const title = titleBlock ? strAt(findChild(titleBlock, "title"), 1, "") : "";
  const rev = titleBlock ? strAt(findChild(titleBlock, "rev"), 1, "") : "";

  // Count copper layers
  const layersNode = findChild(pcb, "layers");
  let copperLayerCount = 0;
  if (layersNode) {
    for (let i = 1; i < layersNode.length; i++) {
      const entry = layersNode[i];
      if (isList(entry)) {
        const lname = strAt(entry, 1);
        if (lname.endsWith(".Cu")) copperLayerCount++;
      }
    }
  }
  const layerCount = copperLayerCount >= 2 ? copperLayerCount : 2;

  // Build integer net ID -> net name table (KiCad 6/7/8/9)
  const netIdMap = new Map<string, string>();
  for (const netNode of findChildren(pcb, "net")) {
    const idStr = strAt(netNode, 1);
    const nameStr = strAt(netNode, 2);
    if (idStr) netIdMap.set(idStr, nameStr);
  }

  const resolveNet = (netNode: ReturnType<typeof parseSExpr> | undefined): string => {
    if (!netNode || !isList(netNode)) return "";
    // KiCad 8 pad: (net 1 "BAT+") ; KiCad 8 segment: (net 1) ; KiCad 10 segment: (net "BAT+")
    if (netNode.length >= 3 && typeof netNode[2] === "string") {
      return netNode[2];
    }
    const v = strAt(netNode, 1);
    if (!v) return "";
    return netIdMap.get(v) ?? v;
  };

  const segments: KicadSegment[] = [];
  const arcs: KicadArc[] = [];
  const vias: KicadVia[] = [];
  const pads: KicadPad[] = [];
  const edgeCuts: KicadGraphicItem[] = [];
  const silkItems: KicadGraphicItem[] = [];
  const footprints: KicadFootprintRef[] = [];

  const edgeBounds = emptyBounds();
  const fallbackBounds = emptyBounds();

  const netBuckets = new Map<
    string,
    {
      widths: number[];
      layers: Set<string>;
      segs: Array<{ x1: number; y1: number; x2: number; y2: number; width: number }>;
    }
  >();

  const recordTrack = (
    net: string,
    layer: string,
    width: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    if (!Number.isFinite(width) || width <= 0) return;
    const key = net || "unnamed";
    let bucket = netBuckets.get(key);
    if (!bucket) {
      bucket = { widths: [], layers: new Set(), segs: [] };
      netBuckets.set(key, bucket);
    }
    bucket.widths.push(width);
    bucket.layers.add(layer);
    bucket.segs.push({ x1, y1, x2, y2, width });
  };

  for (let i = 1; i < pcb.length; i++) {
    const node = pcb[i];
    if (!isList(node)) continue;
    const tag = tagOf(node);

    if (tag === "segment") {
      const s = findChild(node, "start");
      const e = findChild(node, "end");
      const w = numAt(findChild(node, "width"), 1, 0);
      const layer = strAt(findChild(node, "layer"), 1, "F.Cu");
      const net = resolveNet(findChild(node, "net"));
      if (s && e && w > 0) {
        const x1 = numAt(s, 1);
        const y1 = numAt(s, 2);
        const x2 = numAt(e, 1);
        const y2 = numAt(e, 2);
        segments.push({ x1, y1, x2, y2, width: w, layer, net });
        expandBounds(fallbackBounds, x1, y1, w * 0.5);
        expandBounds(fallbackBounds, x2, y2, w * 0.5);
        recordTrack(net, layer, w, x1, y1, x2, y2);
      }
      continue;
    }

    if (tag === "arc") {
      const s = findChild(node, "start");
      const m = findChild(node, "mid");
      const e = findChild(node, "end");
      const w = numAt(findChild(node, "width"), 1, 0);
      const layer = strAt(findChild(node, "layer"), 1, "F.Cu");
      const net = resolveNet(findChild(node, "net"));
      if (s && m && e && w > 0) {
        const x1 = numAt(s, 1);
        const y1 = numAt(s, 2);
        const xm = numAt(m, 1);
        const ym = numAt(m, 2);
        const x2 = numAt(e, 1);
        const y2 = numAt(e, 2);
        arcs.push({ x1, y1, xm, ym, x2, y2, width: w, layer, net });
        expandBounds(fallbackBounds, x1, y1, w * 0.5);
        expandBounds(fallbackBounds, xm, ym, w * 0.5);
        expandBounds(fallbackBounds, x2, y2, w * 0.5);
        recordTrack(net, layer, w, x1, y1, x2, y2);
      }
      continue;
    }

    if (tag === "via") {
      const at = findChild(node, "at");
      if (at) {
        const x = numAt(at, 1);
        const y = numAt(at, 2);
        const size = numAt(findChild(node, "size"), 1, 0.6);
        const drill = numAt(findChild(node, "drill"), 1, 0.3);
        const net = resolveNet(findChild(node, "net"));
        vias.push({ x, y, size, drill, net });
        expandBounds(fallbackBounds, x, y, size * 0.5);
      }
      continue;
    }

    if (tag === "gr_line" || tag === "gr_rect" || tag === "gr_arc" || tag === "gr_circle" || tag === "gr_poly") {
      const g = extractGraphicItem(node);
      if (!g) continue;
      if (g.layer === "Edge.Cuts") {
        edgeCuts.push(g);
        expandFromGraphic(edgeBounds, g);
      } else if (g.layer === "F.SilkS" || g.layer === "F.Silkscreen" || g.layer === "B.SilkS" || g.layer === "B.Silkscreen") {
        if (silkItems.length < 1500) silkItems.push(g);
      }
      continue;
    }

    if (tag === "footprint" || tag === "module") {
      const at = findChild(node, "at");
      const fx = numAt(at, 1, 0);
      const fy = numAt(at, 2, 0);
      const frot = numAt(at, 3, 0);
      const flayer = strAt(findChild(node, "layer"), 1, "F.Cu");

      let ref = "";
      let value = "";
      for (const prop of findChildren(node, "property")) {
        const pname = strAt(prop, 1);
        if (pname === "Reference") ref = strAt(prop, 2);
        else if (pname === "Value") value = strAt(prop, 2);
      }
      if (!ref) {
        for (const fpt of findChildren(node, "fp_text")) {
          const kind = strAt(fpt, 1);
          if (kind === "reference") ref = strAt(fpt, 2);
          else if (kind === "value" && !value) value = strAt(fpt, 2);
        }
      }

      if (ref) {
        footprints.push({
          ref,
          value: value || undefined,
          xMm: Number(fx.toFixed(2)),
          yMm: Number(fy.toFixed(2)),
          layer: flayer,
        });
      }

      for (let j = 1; j < node.length; j++) {
        const child = node[j];
        if (!isList(child)) continue;
        const ctag = tagOf(child);

        if (ctag === "pad") {
          const kind = strAt(child, 2, "smd");
          const shape = strAt(child, 3, "rect");
          const pat = findChild(child, "at");
          const psize = findChild(child, "size");
          const drillNode = findChild(child, "drill");
          const layersChild = findChild(child, "layers");
          const pnet = resolveNet(findChild(child, "net"));

          const lx = numAt(pat, 1, 0);
          const ly = numAt(pat, 2, 0);
          const prot = numAt(pat, 3, frot);
          const sx = numAt(psize, 1, 1.0);
          const sy = numAt(psize, 2, sx);
          // Handle (drill 1.0) or (drill oval 1.0 1.5)
          const drill = drillNode
            ? drillNode[1] === "oval"
              ? numAt(drillNode, 2, 0)
              : numAt(drillNode, 1, 0)
            : 0;
          const padLayers: string[] = [];
          if (layersChild) {
            for (let k = 1; k < layersChild.length; k++) {
              if (typeof layersChild[k] === "string") padLayers.push(layersChild[k] as string);
            }
          }

          const [rx, ry] = rotPt(lx, ly, frot);
          const wx = fx + rx;
          const wy = fy + ry;
          pads.push({
            x: wx,
            y: wy,
            sx,
            sy,
            rot: prot,
            kind,
            shape,
            drill,
            layers: padLayers,
            net: pnet,
            ref,
          });
          expandBounds(fallbackBounds, wx, wy, Math.max(sx, sy) * 0.5);
        } else if (
          ctag === "fp_line" ||
          ctag === "fp_rect" ||
          ctag === "fp_arc" ||
          ctag === "fp_circle" ||
          ctag === "fp_poly"
        ) {
          const g = extractGraphicItem(child, fx, fy, frot);
          if (!g) continue;
          if (g.layer === "Edge.Cuts") {
            edgeCuts.push(g);
            expandFromGraphic(edgeBounds, g);
          } else if (
            (g.layer === "F.SilkS" ||
              g.layer === "F.Silkscreen" ||
              g.layer === "B.SilkS" ||
              g.layer === "B.Silkscreen") &&
            silkItems.length < 1500
          ) {
            silkItems.push(g);
          }
        }
      }
    }
  }

  // Fallback board bounds if Edge.Cuts absent
  const boardBounds: MmBounds = hasValidBounds(edgeBounds)
    ? edgeBounds
    : hasValidBounds(fallbackBounds)
      ? {
          minX: fallbackBounds.minX - 2,
          minY: fallbackBounds.minY - 2,
          maxX: fallbackBounds.maxX + 2,
          maxY: fallbackBounds.maxY + 2,
        }
      : { minX: 0, minY: 0, maxX: 100, maxY: 60 };

  const widthMm = Number((boardBounds.maxX - boardBounds.minX).toFixed(2));
  const heightMm = Number((boardBounds.maxY - boardBounds.minY).toFixed(2));
  const boardDimensionsMm: BoardDimensionsMm = {
    width: widthMm,
    height: heightMm,
    areaMm2: Math.round(widthMm * heightMm),
    layers: layerCount,
    copperOz: 1,
  };

  // Compute per-net width statistics + tight bottleneck bounding boxes
  const netStats: Record<string, KicadNetGeoStats> = {};
  let minPowerTraceMm: number | null = null;

  const sortedNets = [...netBuckets.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [netName, data] of sortedNets) {
    const minMm = Number(Math.min(...data.widths).toFixed(3));
    const maxMm = Number(Math.max(...data.widths).toFixed(3));

    const allBounds = emptyBounds();
    const narrowSegs: typeof data.segs = [];
    for (const seg of data.segs) {
      expandBounds(allBounds, seg.x1, seg.y1, seg.width * 0.5);
      expandBounds(allBounds, seg.x2, seg.y2, seg.width * 0.5);
      if (seg.width <= minMm + 0.025) {
        narrowSegs.push(seg);
      }
    }

    // Build a focused bottleneck box around the narrowest segments (if they spread across
    // >55% of board area, focus on the densest cluster so UI overlays stay readable!)
    const narrowBounds = emptyBounds();
    for (const seg of narrowSegs) {
      expandBounds(narrowBounds, seg.x1, seg.y1, Math.max(seg.width, 1.5));
      expandBounds(narrowBounds, seg.x2, seg.y2, Math.max(seg.width, 1.5));
    }

    const spanW = narrowBounds.maxX - narrowBounds.minX;
    const spanH = narrowBounds.maxY - narrowBounds.minY;
    let focusedNarrow = narrowBounds;
    if (narrowSegs.length > 2 && (spanW > widthMm * 0.55 || spanH > heightMm * 0.65)) {
      // Pick the narrowest segment with the highest neighbor count within a local window
      const winR = Math.max(8, Math.min(widthMm, heightMm) * 0.25);
      let bestSeg = narrowSegs[0];
      let bestNeighbors = -1;
      for (const cand of narrowSegs) {
        const cx = (cand.x1 + cand.x2) * 0.5;
        const cy = (cand.y1 + cand.y2) * 0.5;
        let cnt = 0;
        for (const other of narrowSegs) {
          const ox = (other.x1 + other.x2) * 0.5;
          const oy = (other.y1 + other.y2) * 0.5;
          if (Math.hypot(ox - cx, oy - cy) <= winR) cnt++;
        }
        if (cnt > bestNeighbors) {
          bestNeighbors = cnt;
          bestSeg = cand;
        }
      }
      const cx = (bestSeg.x1 + bestSeg.x2) * 0.5;
      const cy = (bestSeg.y1 + bestSeg.y2) * 0.5;
      const cluster = emptyBounds();
      for (const seg of narrowSegs) {
        const sx = (seg.x1 + seg.x2) * 0.5;
        const sy = (seg.y1 + seg.y2) * 0.5;
        if (Math.hypot(sx - cx, sy - cy) <= winR) {
          expandBounds(cluster, seg.x1, seg.y1, Math.max(seg.width, 2.0));
          expandBounds(cluster, seg.x2, seg.y2, Math.max(seg.width, 2.0));
        }
      }
      if (hasValidBounds(cluster)) focusedNarrow = cluster;
    }

    netStats[netName] = {
      minMm,
      maxMm,
      minMil: Number((minMm * MM_TO_MIL).toFixed(1)),
      maxMil: Number((maxMm * MM_TO_MIL).toFixed(1)),
      segments: data.segs.length,
      layers: [...data.layers],
      allBounds: hasValidBounds(allBounds) ? allBounds : boardBounds,
      narrowBounds: hasValidBounds(focusedNarrow) ? focusedNarrow : boardBounds,
    };

    if (isPowerOrMotorNet(netName)) {
      if (minPowerTraceMm === null || minMm < minPowerTraceMm) {
        minPowerTraceMm = minMm;
      }
    }
  }

  return {
    formatVersion,
    title,
    rev,
    boardBounds,
    boardDimensionsMm,
    netCount: Math.max(netIdMap.size, netBuckets.size),
    segments,
    arcs,
    vias,
    pads,
    edgeCuts,
    silkItems,
    footprints,
    netStats,
    minPowerTraceMm,
  };
}

/**
 * Pure TypeScript summary parser supporting KiCad 6/7/8/9/10 single-line & multi-line formats.
 */
export function parseKicadPcb(content: string): KicadPcbSummary {
  const geo = parseKicadGeometry(content);
  const netTrackWidthsMm: Record<string, KicadNetTrackStats> = {};
  for (const [net, stat] of Object.entries(geo.netStats)) {
    netTrackWidthsMm[net] = {
      minMm: stat.minMm,
      maxMm: stat.maxMm,
      minMil: stat.minMil,
      maxMil: stat.maxMil,
      segments: stat.segments,
    };
  }

  return {
    formatVersion: geo.formatVersion,
    netCount: geo.netCount,
    segmentCount: geo.segments.length + geo.arcs.length,
    viaCount: geo.vias.length,
    footprintCount: geo.footprints.length,
    minPowerTraceMm: geo.minPowerTraceMm,
    netTrackWidthsMm,
    footprints: geo.footprints.slice(0, 120),
  };
}

export function parseKicadDrcJson(jsonText: string): KicadDrcSummary {
  const parsed = JSON.parse(jsonText) as {
    violations?: Array<{
      severity?: string;
      type?: string;
      description?: string;
    }>;
    unconnected_items?: unknown[];
  };

  const violations = parsed.violations ?? [];
  const errors = violations.filter((v) => v.severity === "error").length;
  const silkOverlaps = violations.filter(
    (v) => v.type === "silk_overlap" || v.type === "silk_over_copper"
  ).length;
  const benignLibWarnings = violations.filter(
    (v) => v.type === "lib_footprint_mismatch" || v.type === "lib_footprint_issues"
  ).length;
  const unconnected = parsed.unconnected_items?.length ?? 0;

  const sampleViolations = violations
    .filter((v) => v.type !== "lib_footprint_mismatch" && v.type !== "lib_footprint_issues")
    .slice(0, 6)
    .map((v) => `[${v.severity ?? "info"}] ${v.type ?? "drc"}: ${v.description ?? ""}`);

  return {
    errors,
    unconnected,
    silkOverlaps,
    benignLibWarnings,
    sampleViolations,
  };
}

export function buildKicadSpecSummary(
  pcb: KicadPcbSummary,
  drc?: KicadDrcSummary
): string {
  const lines = [
    `### Native KiCad PCB Extraction (v${pcb.formatVersion})`,
    `- **Geometry:** ${pcb.segmentCount} copper segments, ${pcb.viaCount} vias, ${pcb.netCount} routed nets, ${pcb.footprintCount} footprints.`,
  ];

  if (drc) {
    lines.push(
      `- **KiCad DRC:** ${drc.errors} errors, ${drc.unconnected} unconnected nets, ${drc.silkOverlaps} silkscreen overlaps (${drc.benignLibWarnings} benign custom library warnings).`
    );
  }

  const powerEntries = Object.entries(pcb.netTrackWidthsMm)
    .filter(([net]) => isPowerOrMotorNet(net))
    .slice(0, 14);

  if (powerEntries.length > 0) {
    lines.push(`- **Extracted Power / Motor Trace Widths (mm / mil):**`);
    for (const [net, stat] of powerEntries) {
      lines.push(
        `  - \`${net}\`: ${stat.minMm}–${stat.maxMm} mm (${stat.minMil}–${stat.maxMil} mil, ${stat.segments} segs)`
      );
    }
  }

  return lines.join("\n");
}
