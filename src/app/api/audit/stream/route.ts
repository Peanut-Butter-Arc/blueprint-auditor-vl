import { NextRequest } from "next/server";
import { z } from "zod";
import type { AuditStreamEvent, BlueprintCase } from "@/lib/types";
import { parseKicadDrcJson, parseKicadPcb } from "@/lib/blueprint/kicadParser";
import { renderKicadPcbToSvg } from "@/lib/blueprint/kicadRenderer";
import { getBlueprintSampleById } from "@/lib/blueprint/samples";
import { runDemoReplayCascade, runLiveNemotronCascade } from "@/lib/nebius/cascade";
import { checkRateLimit, extractClientIp } from "@/lib/security/rateLimit";
import { parseSimpleBomCsv } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AuditRequestSchema = z.object({
  mode: z.enum(["demo", "live"]).default("demo"),
  blueprintId: z.string().optional(),
  fast: z.boolean().optional(),
  customBlueprint: z
    .object({
      code: z.string().min(1).max(60),
      title: z.string().min(1).max(160),
      imageDataUrl: z.string().optional(),
      svgContent: z.string().optional(),
      bomCsv: z.string().default(""),
      specMarkdown: z.string().default(""),
      kicadPcbText: z.string().optional(),
      drcJsonText: z.string().optional(),
    })
    .optional(),
});

function encodeSse(event: AuditStreamEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

export async function POST(req: NextRequest) {
  let payload: z.infer<typeof AuditRequestSchema>;
  try {
    payload = AuditRequestSchema.parse(await req.json());
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Invalid request payload" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Optional session-only BYOK Nebius key (never persisted or logged)
  const byokKey = req.headers.get("x-nebius-api-key")?.trim() || undefined;
  const clientIp = extractClientIp(req.headers);
  const bucket =
    payload.mode === "live" ? (byokKey ? "live_byok" : "live_server") : "demo";
  const rl = checkRateLimit(clientIp, bucket);

  if (!rl.allowed) {
    const errEvent: AuditStreamEvent = {
      type: "error",
      code: "RATE_LIMIT_EXCEEDED",
      message:
        bucket === "live_server"
          ? `Hosted Live Nebius quota reached (${rl.limit} audits per 15 min per IP to protect hackathon credits). Retry in ${rl.retryAfterSec}s, paste your own Nebius key in session memory (Key icon in header), or switch to Demo mode.`
          : `Rate limit reached (${rl.limit} requests per 15 min). Please retry in ${rl.retryAfterSec}s.`,
      recoverable: true,
    };
    return new Response(`data: ${JSON.stringify(errEvent)}\n\n`, {
      status: 429,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "Retry-After": String(rl.retryAfterSec),
      },
    });
  }

  let bp: BlueprintCase | undefined;
  const rawKicadPcbText = payload.customBlueprint?.kicadPcbText;

  if (payload.customBlueprint) {
    const bomItems = parseSimpleBomCsv(payload.customBlueprint.bomCsv);
    let svgContent = payload.customBlueprint.svgContent;
    let bottomSvgContent: string | undefined;
    let width = 1600;
    let height = 1000;
    let boardDimensionsMm: BlueprintCase["boardDimensionsMm"];

    // Zero-PNG standalone .kicad_pcb support: render vector copper SVG directly on server if needed!
    if (rawKicadPcbText && !svgContent && !payload.customBlueprint.imageDataUrl) {
      const rendered = renderKicadPcbToSvg(rawKicadPcbText, payload.customBlueprint.code);
      svgContent = rendered.svgContent;
      bottomSvgContent = rendered.bottomSvgContent;
      width = rendered.width;
      height = rendered.height;
      boardDimensionsMm = rendered.boardDimensionsMm;
    }

    bp = {
      id: `custom-${Date.now()}`,
      code: payload.customBlueprint.code,
      title: payload.customBlueprint.title,
      discipline: "Custom",
      revision: "Custom",
      isRealHardware: Boolean(rawKicadPcbText),
      description: "User-uploaded engineering blueprint audit package.",
      imageDataUrl: payload.customBlueprint.imageDataUrl,
      svgContent,
      bottomSvgContent,
      boardDimensionsMm,
      width,
      height,
      kicadSummary: rawKicadPcbText ? parseKicadPcb(rawKicadPcbText) : undefined,
      drcSummary: payload.customBlueprint.drcJsonText
        ? (() => {
            try {
              return parseKicadDrcJson(payload.customBlueprint.drcJsonText);
            } catch {
              return undefined;
            }
          })()
        : undefined,
      bomCsv: payload.customBlueprint.bomCsv,
      bomItems,
      specMarkdown: payload.customBlueprint.specMarkdown,
      specClauses: payload.customBlueprint.specMarkdown
        .split(/\r?\n/)
        .filter((l) => l.trim().startsWith("-"))
        .map((line, i) => ({
          id: `RULE-${i + 1}`,
          standard: "Custom Spec",
          title: `Requirement ${i + 1}`,
          requirement: line.replace(/^-+\s*/, "").trim(),
        })),
    };
  } else if (payload.blueprintId) {
    bp = getBlueprintSampleById(payload.blueprintId);
  }

  if (!bp) {
    return new Response(JSON.stringify({ error: "Blueprint not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const generator =
          payload.mode === "live"
            ? runLiveNemotronCascade(bp!, {
                apiKeyOverride: byokKey,
                kicadPcbText: rawKicadPcbText,
              })
            : runDemoReplayCascade(bp!, {
                fast: payload.fast,
                kicadPcbText: rawKicadPcbText,
              });

        for await (const event of generator) {
          controller.enqueue(encodeSse(event));
        }
      } catch (err) {
        controller.enqueue(
          encodeSse({
            type: "error",
            code: "STREAM_EXCEPTION",
            message: err instanceof Error ? err.message : String(err),
            recoverable: true,
          })
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-RateLimit-Remaining": String(rl.remaining),
      "X-RateLimit-Limit": String(rl.limit),
    },
  });
}
