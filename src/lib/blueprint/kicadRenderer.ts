import type { BoardDimensionsMm, NormalizedBBox } from "@/lib/types";
import {
  isPowerOrMotorNet,
  MOTOR_NET_REGEX,
  parseKicadGeometry,
  type KicadBoardGeometry,
  type KicadGraphicItem,
  type MmBounds,
} from "./kicadParser";

export interface RenderedKicadSvg {
  svgContent: string;
  bottomSvgContent: string;
  width: number;
  height: number;
  boardDimensionsMm: BoardDimensionsMm;
  netBBoxesNorm: Record<string, NormalizedBBox>;
  narrowestNetBBoxesNorm: Record<string, NormalizedBBox>;
  geometry: KicadBoardGeometry;
}

function f(n: number): string {
  return Number.isFinite(n) ? Number(n.toFixed(2)).toString() : "0";
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function arcToSvgPath(
  x1: number,
  y1: number,
  xm: number,
  ym: number,
  x2: number,
  y2: number
): string {
  const d = 2 * (x1 * (ym - y2) + xm * (y2 - y1) + x2 * (y1 - ym));
  if (Math.abs(d) < 1e-6) {
    return `M ${f(x1)} ${f(y1)} L ${f(x2)} ${f(y2)}`;
  }
  const ux =
    ((x1 * x1 + y1 * y1) * (ym - y2) +
      (xm * xm + ym * ym) * (y2 - y1) +
      (x2 * x2 + y2 * y2) * (y1 - ym)) /
    d;
  const uy =
    ((x1 * x1 + y1 * y1) * (x2 - xm) +
      (xm * xm + ym * ym) * (x1 - x2) +
      (x2 * x2 + y2 * y2) * (xm - x1)) /
    d;
  const r = Math.hypot(x1 - ux, y1 - uy);
  if (!Number.isFinite(r) || r > 1e5) {
    return `M ${f(x1)} ${f(y1)} L ${f(x2)} ${f(y2)}`;
  }

  const normAng = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const a1 = normAng(Math.atan2(y1 - uy, x1 - ux));
  const am = normAng(Math.atan2(ym - uy, xm - ux));
  const a2 = normAng(Math.atan2(y2 - uy, x2 - ux));

  const cwSpan = (from: number, to: number) => normAng(to - from);
  const span12 = cwSpan(a1, a2);
  const span1m = cwSpan(a1, am);
  const sweepFlag = span1m < span12 ? 1 : 0;
  const arcSpan = sweepFlag === 1 ? span12 : 2 * Math.PI - span12;
  const largeArcFlag = arcSpan > Math.PI ? 1 : 0;

  return `M ${f(x1)} ${f(y1)} A ${f(r)} ${f(r)} 0 ${largeArcFlag} ${sweepFlag} ${f(x2)} ${f(y2)}`;
}

function renderGraphic(
  g: KicadGraphicItem,
  mapX: (x: number) => number,
  mapY: (y: number) => number,
  scale: number,
  stroke: string,
  minStrokePx = 1.2,
  opacity = 1
): string {
  const sw = Math.max(minStrokePx, g.width * scale);
  const op = opacity < 1 ? ` opacity="${opacity}"` : "";

  if (g.kind === "line") {
    return `<line x1="${f(mapX(g.x1))}" y1="${f(mapY(g.y1))}" x2="${f(mapX(g.x2))}" y2="${f(mapY(g.y2))}" stroke="${stroke}" stroke-width="${f(sw)}" stroke-linecap="round"${op}/>`;
  }
  if (g.kind === "rect") {
    const x1 = mapX(g.x1);
    const x2 = mapX(g.x2);
    const y1 = mapY(g.y1);
    const y2 = mapY(g.y2);
    return `<rect x="${f(Math.min(x1, x2))}" y="${f(Math.min(y1, y2))}" width="${f(Math.abs(x2 - x1))}" height="${f(Math.abs(y2 - y1))}" fill="none" stroke="${stroke}" stroke-width="${f(sw)}"${op}/>`;
  }
  if (g.kind === "arc") {
    const d = arcToSvgPath(
      mapX(g.x1),
      mapY(g.y1),
      mapX(g.xm),
      mapY(g.ym),
      mapX(g.x2),
      mapY(g.y2)
    );
    return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${f(sw)}" stroke-linecap="round"${op}/>`;
  }
  if (g.kind === "circle") {
    return `<circle cx="${f(mapX(g.cx))}" cy="${f(mapY(g.cy))}" r="${f(g.r * scale)}" fill="none" stroke="${stroke}" stroke-width="${f(sw)}"${op}/>`;
  }
  if (g.kind === "poly") {
    const pts = g.pts.map(([x, y]) => `${f(mapX(x))},${f(mapY(y))}`).join(" ");
    return `<polygon points="${pts}" fill="none" stroke="${stroke}" stroke-width="${f(sw)}"${op}/>`;
  }
  return "";
}

function buildSideSvg(
  geo: KicadBoardGeometry,
  side: "top" | "bottom",
  canvasW: number,
  canvasH: number,
  scale: number,
  offsetX: number,
  offsetY: number,
  labelTitle: string
): string {
  const bb = geo.boardBounds;
  const mapX = (x: number) =>
    side === "top"
      ? offsetX + (x - bb.minX) * scale
      : offsetX + (bb.maxX - x) * scale;
  const mapY = (y: number) => offsetY + (y - bb.minY) * scale;

  const bx = offsetX;
  const by = offsetY;
  const bw = (bb.maxX - bb.minX) * scale;
  const bh = (bb.maxY - bb.minY) * scale;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasW} ${canvasH}" width="${canvasW}" height="${canvasH}">`,
    `<defs>`,
    `  <pattern id="cadgrid_${side}" width="32" height="32" patternUnits="userSpaceOnUse">`,
    `    <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#13213A" stroke-width="0.8"/>`,
    `  </pattern>`,
    `</defs>`,
    `<rect width="${canvasW}" height="${canvasH}" fill="#070B14"/>`,
    `<rect width="${canvasW}" height="${canvasH}" fill="url(#cadgrid_${side})" opacity="0.55"/>`
  );

  // FR-4 Board substrate fill inside bounding rect
  parts.push(
    `<rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" rx="${f(Math.min(18, 2.5 * scale))}" fill="#0E2A1E" stroke="#1F593D" stroke-width="1.5"/>`
  );

  // Determine back vs front copper rendering order
  const backLayer = side === "top" ? "B.Cu" : "F.Cu";
  const frontLayer = side === "top" ? "F.Cu" : "B.Cu";

  const renderTracksForLayer = (layerFilter: string, isPrimary: boolean) => {
    const out: string[] = [];
    const maxSegs = 6000;
    let drawn = 0;

    for (const seg of geo.segments) {
      if (drawn >= maxSegs) break;
      const match =
        layerFilter === "INNER"
          ? seg.layer !== "F.Cu" && seg.layer !== "B.Cu"
          : seg.layer === layerFilter;
      if (!match) continue;
      drawn++;

      const isPower = isPowerOrMotorNet(seg.net);
      const isMotor = MOTOR_NET_REGEX.test(seg.net);
      const color = isPrimary
        ? isPower && !isMotor
          ? "#FB7185" // Rose-copper highlight for high-current power buses
          : isMotor
            ? "#F59E0B" // Amber-copper highlight for motor outputs
            : "#F97316" // Vivid orange for standard top copper
        : layerFilter === "INNER"
          ? "#A78BFA"
          : "#38BDF8"; // Cyan for opposite-side copper
      const opacity = isPrimary ? 0.92 : 0.45;
      const sw = Math.max(1.2, seg.width * scale);
      out.push(
        `<line x1="${f(mapX(seg.x1))}" y1="${f(mapY(seg.y1))}" x2="${f(mapX(seg.x2))}" y2="${f(mapY(seg.y2))}" stroke="${color}" stroke-width="${f(sw)}" stroke-linecap="round" opacity="${opacity}"/>`
      );
    }

    for (const arc of geo.arcs) {
      const match =
        layerFilter === "INNER"
          ? arc.layer !== "F.Cu" && arc.layer !== "B.Cu"
          : arc.layer === layerFilter;
      if (!match) continue;
      const color = isPrimary ? "#F97316" : "#38BDF8";
      const sw = Math.max(1.2, arc.width * scale);
      const d = arcToSvgPath(
        mapX(arc.x1),
        mapY(arc.y1),
        mapX(arc.xm),
        mapY(arc.ym),
        mapX(arc.x2),
        mapY(arc.y2)
      );
      out.push(
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(sw)}" stroke-linecap="round" opacity="${isPrimary ? 0.92 : 0.45}"/>`
      );
    }

    return out.join("");
  };

  parts.push(`<g id="copper_secondary">${renderTracksForLayer(backLayer, false)}</g>`);
  parts.push(`<g id="copper_inner">${renderTracksForLayer("INNER", false)}</g>`);
  parts.push(`<g id="copper_primary">${renderTracksForLayer(frontLayer, true)}</g>`);

  // Pads (THT & SMD) + drill holes
  const padParts: string[] = [];
  const drillParts: string[] = [];
  for (const pad of geo.pads) {
    const px = mapX(pad.x);
    const py = mapY(pad.y);
    const w = Math.max(2, pad.sx * scale);
    const h = Math.max(2, pad.sy * scale);

    if (pad.kind === "np_thru_hole") {
      const r = Math.max(2.2, (pad.drill > 0 ? pad.drill : pad.sx) * 0.5 * scale);
      drillParts.push(
        `<circle cx="${f(px)}" cy="${f(py)}" r="${f(r)}" fill="#070B14" stroke="#94A3B8" stroke-width="1.4"/>`
      );
      continue;
    }

    const onFront =
      pad.kind === "thru_hole" ||
      pad.layers.some((l) => l === "*.Cu" || l === frontLayer);
    const onBack =
      pad.kind === "thru_hole" ||
      pad.layers.some((l) => l === "*.Cu" || l === backLayer);

    if (!onFront && !onBack) continue;
    const fill = onFront ? "#EAB308" : "#0EA5E9";
    const op = onFront ? 0.95 : 0.35;
    const rotDeg = side === "top" ? -pad.rot : pad.rot;
    const transform = Math.abs(rotDeg) > 0.1 ? ` transform="rotate(${f(rotDeg)} ${f(px)} ${f(py)})"` : "";

    if (pad.shape === "circle") {
      padParts.push(
        `<circle cx="${f(px)}" cy="${f(py)}" r="${f(w * 0.5)}" fill="${fill}" opacity="${op}"/>`
      );
    } else if (pad.shape === "oval") {
      padParts.push(
        `<rect x="${f(px - w * 0.5)}" y="${f(py - h * 0.5)}" width="${f(w)}" height="${f(h)}" rx="${f(Math.min(w, h) * 0.5)}" fill="${fill}" opacity="${op}"${transform}/>`
      );
    } else {
      const rx = pad.shape === "roundrect" ? Math.min(w, h) * 0.22 : 1.2;
      padParts.push(
        `<rect x="${f(px - w * 0.5)}" y="${f(py - h * 0.5)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="${fill}" opacity="${op}"${transform}/>`
      );
    }

    if (pad.drill > 0) {
      drillParts.push(
        `<circle cx="${f(px)}" cy="${f(py)}" r="${f(Math.max(1.2, pad.drill * 0.5 * scale))}" fill="#070B14"/>`
      );
    }
  }
  parts.push(`<g id="pads">${padParts.join("")}</g>`);

  // Vias
  const viaParts: string[] = [];
  for (const via of geo.vias) {
    const vx = mapX(via.x);
    const vy = mapY(via.y);
    const rOuter = Math.max(1.8, via.size * 0.5 * scale);
    const rDrill = Math.max(0.9, via.drill * 0.5 * scale);
    viaParts.push(
      `<circle cx="${f(vx)}" cy="${f(vy)}" r="${f(rOuter)}" fill="#CBD5E1" opacity="0.88"/>`,
      `<circle cx="${f(vx)}" cy="${f(vy)}" r="${f(rDrill)}" fill="#070B14"/>`
    );
  }
  parts.push(`<g id="vias">${viaParts.join("")}</g>`);
  parts.push(`<g id="drills">${drillParts.join("")}</g>`);

  // Silkscreen outlines (active side)
  const targetSilk = side === "top" ? ["F.SilkS", "F.Silkscreen"] : ["B.SilkS", "B.Silkscreen"];
  const silkParts: string[] = [];
  for (const s of geo.silkItems) {
    if (!targetSilk.includes(s.layer)) continue;
    silkParts.push(renderGraphic(s, mapX, mapY, scale, "#E2E8F0", 1.0, 0.72));
  }
  parts.push(`<g id="silkscreen">${silkParts.join("")}</g>`);

  // Edge.Cuts crisp board outline
  if (geo.edgeCuts.length > 0) {
    const edgeParts = geo.edgeCuts.map((e) =>
      renderGraphic(e, mapX, mapY, scale, "#76B900", 2.2, 0.98)
    );
    parts.push(`<g id="edge_cuts">${edgeParts.join("")}</g>`);
  }

  // Footprint reference labels (clean non-cluttered subset: prioritize U*, J*, C_BULK*, Q*, D*, L*, T*)
  const labelParts: string[] = [];
  const prioritized = [...geo.footprints].sort((a, b) => {
    const score = (ref: string) =>
      /^(U|J|P|CON|BAT|MOD|M|Q|L|T|C_BULK)/i.test(ref) ? 0 : 1;
    return score(a.ref) - score(b.ref);
  });
  let labelsDrawn = 0;
  for (const fp of prioritized) {
    if (labelsDrawn >= 42) break;
    const isThisSide =
      side === "top" ? fp.layer === "F.Cu" : fp.layer === "B.Cu";
    if (!isThisSide && geo.footprints.length > 25) continue;
    const lx = mapX(fp.xMm);
    const ly = mapY(fp.yMm);
    labelParts.push(
      `<text x="${f(lx)}" y="${f(ly - 5)}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="700" fill="#F8FAFC" stroke="#070B14" stroke-width="3" paint-order="stroke">${escapeXml(fp.ref)}</text>`
    );
    labelsDrawn++;
  }
  parts.push(`<g id="ref_labels">${labelParts.join("")}</g>`);

  // Top CAD HUD bar & Legend
  const dimLabel = `${geo.boardDimensionsMm.width} × ${geo.boardDimensionsMm.height} mm (${geo.boardDimensionsMm.areaMm2.toLocaleString()} mm²) · ${geo.segments.length + geo.arcs.length} segs · ${geo.vias.length} vias · ${geo.netCount} nets`;
  parts.push(
    `<rect x="16" y="14" width="${canvasW - 32}" height="42" rx="8" fill="#0B1221" stroke="#1E2F4D" stroke-width="1.2"/>`,
    `<text x="32" y="40" font-family="ui-monospace, SFMono-Regular, monospace" font-size="15" font-weight="700" fill="#F8FAFC">${escapeXml(labelTitle)} [${side.toUpperCase()} COPPER]</text>`,
    `<text x="${canvasW - 32}" y="40" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="13" fill="#7DD3FC">${escapeXml(dimLabel)}</text>`
  );

  // Bottom Legend Bar
  const ly = canvasH - 22;
  parts.push(
    `<g font-family="ui-monospace, SFMono-Regular, monospace" font-size="12" fill="#CBD5E1">`,
    `<circle cx="34" cy="${ly - 4}" r="5" fill="#FB7185"/><text x="46" y="${ly}">Power Bus</text>`,
    `<circle cx="144" cy="${ly - 4}" r="5" fill="#F59E0B"/><text x="156" y="${ly}">Motor Nets</text>`,
    `<circle cx="264" cy="${ly - 4}" r="5" fill="#F97316"/><text x="276" y="${ly}">${frontLayer}</text>`,
    `<circle cx="344" cy="${ly - 4}" r="5" fill="#38BDF8"/><text x="356" y="${ly}">${backLayer}</text>`,
    `<circle cx="424" cy="${ly - 4}" r="5" fill="#EAB308"/><text x="436" y="${ly}">Pads</text>`,
    `<circle cx="496" cy="${ly - 4}" r="5" fill="#76B900"/><text x="508" y="${ly}">Edge.Cuts (KiCad v${escapeXml(geo.formatVersion)})</text>`,
    `</g>`
  );

  parts.push(`</svg>`);
  return parts.join("\n");
}

/**
 * Pure-TS zero-dependency SVG renderer for any KiCad 6/7/8/9/10 `.kicad_pcb` file.
 * Runs identically in the browser (instant upload preview) and on Node.js/Vercel serverless.
 */
export function renderKicadPcbToSvg(
  pcbContent: string,
  boardCode = "CUSTOM-PCB"
): RenderedKicadSvg {
  const geo = parseKicadGeometry(pcbContent);
  const bb = geo.boardBounds;
  const boardW = Math.max(1, bb.maxX - bb.minX);
  const boardH = Math.max(1, bb.maxY - bb.minY);

  const canvasW = 1600;
  const padX = 76;
  const padTop = 82;
  const padBottom = 64;

  const usableW = canvasW - padX * 2;
  // Choose proportional canvas height cleanly clamped to [660, 1120]
  const rawCanvasH = Math.round((boardH / boardW) * usableW + padTop + padBottom);
  const canvasH = Math.max(660, Math.min(1120, rawCanvasH));
  const usableH = canvasH - padTop - padBottom;

  const scale = Math.min(usableW / boardW, usableH / boardH);
  const renderedW = boardW * scale;
  const renderedH = boardH * scale;
  const offsetX = (canvasW - renderedW) * 0.5;
  const offsetY = padTop + (usableH - renderedH) * 0.5;

  const mapMmBBoxToNorm = (b: MmBounds): NormalizedBBox => {
    const x1 = offsetX + (b.minX - bb.minX) * scale;
    const y1 = offsetY + (b.minY - bb.minY) * scale;
    const x2 = offsetX + (b.maxX - bb.minX) * scale;
    const y2 = offsetY + (b.maxY - bb.minY) * scale;

    const nx = Math.max(0.01, Math.min(0.92, (Math.min(x1, x2) - 10) / canvasW));
    const ny = Math.max(0.05, Math.min(0.9, (Math.min(y1, y2) - 10) / canvasH));
    const nw = Math.max(0.08, Math.min(0.98 - nx, (Math.abs(x2 - x1) + 20) / canvasW));
    const nh = Math.max(0.08, Math.min(0.96 - ny, (Math.abs(y2 - y1) + 20) / canvasH));

    return [
      Number(nx.toFixed(4)),
      Number(ny.toFixed(4)),
      Number(nw.toFixed(4)),
      Number(nh.toFixed(4)),
    ];
  };

  const netBBoxesNorm: Record<string, NormalizedBBox> = {};
  const narrowestNetBBoxesNorm: Record<string, NormalizedBBox> = {};

  for (const [net, stat] of Object.entries(geo.netStats)) {
    netBBoxesNorm[net] = mapMmBBoxToNorm(stat.allBounds);
    narrowestNetBBoxesNorm[net] = mapMmBBoxToNorm(stat.narrowBounds);
  }

  const labelTitle = boardCode || geo.title || "CUSTOM-PCB";

  return {
    svgContent: buildSideSvg(geo, "top", canvasW, canvasH, scale, offsetX, offsetY, labelTitle),
    bottomSvgContent: buildSideSvg(
      geo,
      "bottom",
      canvasW,
      canvasH,
      scale,
      offsetX,
      offsetY,
      labelTitle
    ),
    width: canvasW,
    height: canvasH,
    boardDimensionsMm: geo.boardDimensionsMm,
    netBBoxesNorm,
    narrowestNetBBoxesNorm,
    geometry: geo,
  };
}
