import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getBlueprintSampleById } from "@/lib/blueprint/samples";
import { generateBlueprintTiles } from "@/lib/blueprint/tiler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TileRequestSchema = z.object({
  blueprintId: z.string().optional(),
  imageDataUrl: z.string().optional(),
  svgContent: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = TileRequestSchema.parse(await req.json());
    if (body.blueprintId) {
      const bp = getBlueprintSampleById(body.blueprintId);
      if (!bp) {
        return NextResponse.json({ error: `Unknown blueprintId: ${body.blueprintId}` }, { status: 404 });
      }
      const result = await generateBlueprintTiles({ svgContent: bp.svgContent, imageDataUrl: bp.imageDataUrl });
      return NextResponse.json(result);
    }

    if (!body.imageDataUrl && !body.svgContent) {
      return NextResponse.json(
        { error: "Provide blueprintId, svgContent, or imageDataUrl." },
        { status: 400 }
      );
    }

    const result = await generateBlueprintTiles({
      svgContent: body.svgContent,
      imageDataUrl: body.imageDataUrl,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tiling failed" },
      { status: 400 }
    );
  }
}
