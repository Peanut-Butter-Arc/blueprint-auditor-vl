import type { AuditFinding, AuditSummary, BoardSide } from "@/lib/types";

const COLORS = {
  CRITICAL: { stroke: "#f43f5e", fill: "rgba(244, 63, 94, 0.16)", badgeBg: "#e11d48", text: "#ffffff" },
  WARNING: { stroke: "#f59e0b", fill: "rgba(245, 158, 11, 0.16)", badgeBg: "#d97706", text: "#ffffff" },
  VERIFIED: { stroke: "#10b981", fill: "rgba(16, 185, 129, 0.14)", badgeBg: "#059669", text: "#ffffff" },
};

/**
 * Generates a downloadable high-resolution annotated Redline PNG containing
 * the board/blueprint image, color-coded finding bounding boxes, and an executive
 * summary footer strip.
 */
export async function exportRedlinePng(params: {
  imageSrc: string;
  blueprintCode: string;
  boardSide: BoardSide;
  findings: AuditFinding[];
  summary: AuditSummary | null;
}): Promise<void> {
  const { imageSrc, blueprintCode, boardSide, findings, summary } = params;
  const img = new Image();
  img.crossOrigin = "anonymous";

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not load blueprint image for redline export."));
    img.src = imageSrc;
  });

  const targetWidth = Math.max(1200, img.naturalWidth || 1200);
  const scale = targetWidth / (img.naturalWidth || targetWidth);
  const imgHeight = Math.round((img.naturalHeight || 800) * scale);
  const footerHeight = 92;

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = imgHeight + footerHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  // Draw base image
  ctx.fillStyle = "#070b14";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, targetWidth, imgHeight);

  // Filter findings matching active face (if board has top/bottom sides)
  const visibleFindings = findings.filter((f) => (f.boardSide ?? "top") === boardSide);

  for (const f of visibleFindings) {
    const palette = COLORS[f.severity];
    const x = f.bboxNorm[0] * targetWidth;
    const y = f.bboxNorm[1] * imgHeight;
    const w = f.bboxNorm[2] * targetWidth;
    const h = f.bboxNorm[3] * imgHeight;

    ctx.fillStyle = palette.fill;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = Math.max(3, Math.round(targetWidth / 340));
    ctx.strokeRect(x, y, w, h);

    const label = `${f.id} · ${f.severity} — ${f.title.slice(0, 42)}`;
    const fontSize = Math.max(14, Math.round(targetWidth / 76));
    ctx.font = `bold ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
    const metrics = ctx.measureText(label);
    const padX = 10;
    const badgeH = fontSize + 12;
    const badgeW = Math.min(targetWidth - x - 4, metrics.width + padX * 2);
    const badgeY = Math.max(4, y - badgeH - 4);

    ctx.fillStyle = palette.badgeBg;
    ctx.fillRect(x, badgeY, badgeW, badgeH);
    ctx.fillStyle = palette.text;
    ctx.fillText(label, x + padX, badgeY + fontSize + 1, badgeW - padX * 2);
  }

  // Executive Footer Strip
  ctx.fillStyle = "#0b1221";
  ctx.fillRect(0, imgHeight, targetWidth, footerHeight);
  ctx.fillStyle = "#76b900";
  ctx.fillRect(0, imgHeight, targetWidth, 4);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(
    `BlueprintAuditor VL  ·  ${blueprintCode} (${boardSide.toUpperCase()})`,
    24,
    imgHeight + 40
  );

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "16px ui-monospace, SFMono-Regular, monospace";
  const disp = summary
    ? `${summary.disposition}  |  Score ${summary.complianceScore}/100  |  ${visibleFindings.length} annotated findings on ${boardSide}`
    : `${visibleFindings.length} annotated findings`;
  ctx.fillText(disp, 24, imgHeight + 70);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "14px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "right";
  ctx.fillText("NVIDIA Nemotron 3.5 Super VL × Nebius Token Factory", targetWidth - 24, imgHeight + 70);

  const link = document.createElement("a");
  link.download = `${blueprintCode.replace(/\s+/g, "_")}_${boardSide}_REDLINE.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
