"""FastAPI server for Nebius AI Cloud Serverless AI Endpoints.

Exposes:
  - GET  /health : Reports CUDA availability, GPU device name, and VRAM.
  - POST /tile   : GPU-accelerated Sobel edge-density scoring & multi-scale tiling.
  - POST /eval   : Optional direct benchmark probe trigger.
"""

from __future__ import annotations

import base64

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from eval_harness import run_cascade_probe
from tiler import get_compute_device, slice_blueprint_tiles

app = FastAPI(
    title="BlueprintAuditor VL — Nebius GPU Worker",
    version="0.1.0",
)


class TileRequest(BaseModel):
    imageBase64: str
    rows: int = Field(default=2, ge=1, le=6)
    cols: int = Field(default=3, ge=1, le=6)
    overlap: float = Field(default=0.08, ge=0.0, le=0.25)


@app.get("/health")
def health() -> dict[str, object]:
    device, cuda_available, vram_gb = get_compute_device()
    return {
        "status": "ok",
        "device": device,
        "cudaAvailable": cuda_available,
        "vramGb": vram_gb,
    }


@app.post("/tile")
def tile(req: TileRequest) -> dict[str, object]:
    raw_b64 = req.imageBase64
    if "," in raw_b64 and raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[1]
    try:
        img_bytes = base64.b64decode(raw_b64)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid base64 image: {exc}") from exc

    return slice_blueprint_tiles(
        image_bytes=img_bytes,
        rows=req.rows,
        cols=req.cols,
        overlap=req.overlap,
    )


@app.post("/eval")
def eval_endpoint() -> dict[str, object]:
    return run_cascade_probe()
