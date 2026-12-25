import { NextRequest } from "next/server";
import { z } from "zod";
import type { AuditStreamEvent, BlueprintCase } from "@/lib/types";
import { parseKicadDrcJson, parseKicadPcb } from "@/lib/blueprint/kicadParser";
import { getBlueprintSampleById } from "@/lib/blueprint/samples";
import { runDemoReplayCascade, runLiveNemotronCascade } from "@/lib/nebius/cascade";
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

  let bp: BlueprintCase | undefined;
  if (payload.customBlueprint) {
    const bomItems = parseSimpleBomCsv(payload.customBlueprint.bomCsv);
    bp = {
      id: `custom-${Date.now()}`,
      code: payload.customBlueprint.code,
      title: payload.customBlueprint.title,
      discipline: "Custom",
      revision: "Custom",
      description: "User-uploaded engineering blueprint audit package.",
      imageDataUrl: payload.customBlueprint.imageDataUrl,
      svgContent: payload.customBlueprint.svgContent,
      width: 1600,
      height: 1000,
      kicadSummary: payload.customBlueprint.kicadPcbText
        ? parseKicadPcb(payload.customBlueprint.kicadPcbText)
        : undefined,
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

  if (payload.mode === "demo" && payload.customBlueprint) {
    const errEvent: AuditStreamEvent = {
      type: "error",
      code: "CUSTOM_REQUIRES_LIVE_KEY",
      message:
        "Custom uploaded blueprints require Live Nebius Token Factory Mode (add NEBIUS_API_KEY in .env.local). You can still inspect real multi-scale tiles for your upload in the Tile Inspector tab, or test the full cascade on the 3 built-in blueprints in Demo Replay Mode.",
      recoverable: true,
    };
    return new Response(`data: ${JSON.stringify(errEvent)}\n\n`, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const generator =
          payload.mode === "live"
            ? runLiveNemotronCascade(bp!)
            : runDemoReplayCascade(bp!, { fast: payload.fast });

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
    },
  });
}
