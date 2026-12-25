import type {
  KicadDrcSummary,
  KicadFootprintRef,
  KicadNetTrackStats,
  KicadPcbSummary,
} from "@/lib/types";

const MM_TO_MIL = 39.37007874;
const POWER_NET_REGEX = /^(BAT\+|VBAT_RAW|VBAT_PROT|\+5V|\+5V_REG|5V_SW|M_[A-Z0-9]+|VM|VIN|VCC)/i;

/**
 * Pure TypeScript parser supporting both KiCad 8 single-line integer nets (`(net 4)`)
 * and KiCad 10 multi-line string nets (`(net "+3V3")`).
 */
export function parseKicadPcb(content: string): KicadPcbSummary {
  const versionMatch = /\(kicad_pcb\s+[\s\S]{0,80}?\(version\s+(\d+)\)/.exec(content);
  const formatVersion = versionMatch ? versionMatch[1] : "unknown";

  // Build integer net ID -> net name lookup table (used by KiCad 8)
  const netIdMap = new Map<string, string>();
  const netDefRegex = /\(net\s+(\d+)\s+"([^"]*)"\)/g;
  let m: RegExpExecArray | null;
  while ((m = netDefRegex.exec(content)) !== null) {
    netIdMap.set(m[1], m[2]);
  }

  // Parse copper trace segments across single-line and multi-line formats
  const netBuckets = new Map<string, { widths: number[]; count: number }>();
  const segRegex =
    /\(segment\s+\(start\s+[-\d.]+\s+[-\d.]+\)\s+\(end\s+[-\d.]+\s+[-\d.]+\)\s+\(width\s+([-\d.]+)\)\s+\(layer\s+"[^"]+"\)\s+\(net\s+(?:"([^"]+)"|(\d+))\)/g;

  let segmentCount = 0;
  while ((m = segRegex.exec(content)) !== null) {
    const widthMm = Number(m[1]);
    if (!Number.isFinite(widthMm) || widthMm <= 0) continue;
    const netName = m[2] ?? netIdMap.get(m[3]) ?? m[3] ?? "unnamed";
    const entry = netBuckets.get(netName) ?? { widths: [], count: 0 };
    entry.widths.push(widthMm);
    entry.count++;
    netBuckets.set(netName, entry);
    segmentCount++;
  }

  const viaMatches = content.match(/\(via\s/g);
  const viaCount = viaMatches ? viaMatches.length : 0;

  // Extract footprint references and coordinates
  const footprints: KicadFootprintRef[] = [];
  const fpRegex =
    /\(footprint\s+"[^"]+"[\s\S]*?\(layer\s+"([^"]+)"\)[\s\S]*?\(at\s+([-\d.]+)\s+([-\d.]+)(?:\s+[-\d.]+)?\)[\s\S]*?\(property\s+"Reference"\s+"([^"]+)"/g;
  while ((m = fpRegex.exec(content)) !== null) {
    footprints.push({
      layer: m[1],
      xMm: Number(m[2]),
      yMm: Number(m[3]),
      ref: m[4],
    });
  }

  const netTrackWidthsMm: Record<string, KicadNetTrackStats> = {};
  let minPowerTraceMm: number | null = null;

  const sortedNets = [...netBuckets.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [netName, data] of sortedNets) {
    const minMm = Number(Math.min(...data.widths).toFixed(3));
    const maxMm = Number(Math.max(...data.widths).toFixed(3));
    netTrackWidthsMm[netName] = {
      minMm,
      maxMm,
      minMil: Number((minMm * MM_TO_MIL).toFixed(1)),
      maxMil: Number((maxMm * MM_TO_MIL).toFixed(1)),
      segments: data.count,
    };

    if (POWER_NET_REGEX.test(netName)) {
      if (minPowerTraceMm === null || minMm < minPowerTraceMm) {
        minPowerTraceMm = minMm;
      }
    }
  }

  return {
    formatVersion,
    netCount: Math.max(netIdMap.size, netBuckets.size),
    segmentCount,
    viaCount,
    footprintCount: footprints.length,
    minPowerTraceMm,
    netTrackWidthsMm,
    footprints: footprints.slice(0, 120),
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
    .filter(([net]) => POWER_NET_REGEX.test(net))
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
