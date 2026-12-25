"""GPU-accelerated Sobel edge-density scorer & multi-scale blueprint tiler.

Designed to run inside Nebius AI Cloud Serverless AI Endpoints / Jobs on NVIDIA GPUs
(L40S, H100, H200) via PyTorch CUDA, with seamless CPU fallback for local testing.
"""

from __future__ import annotations

import base64
import io
import time
from typing import Any

import numpy as np
from PIL import Image

try:
    import torch
    import torch.nn.functional as F

    HAS_TORCH = True
except ImportError:
    torch = None  # type: ignore[assignment]
    F = None  # type: ignore[assignment]
    HAS_TORCH = False


def get_compute_device() -> tuple[str, bool, float | None]:
    """Return (device_label, cuda_available, vram_gb)."""
    if HAS_TORCH and torch.cuda.is_available():
        props = torch.cuda.get_device_properties(0)
        vram_gb = round(props.total_memory / (1024**3), 1)
        return props.name, True, vram_gb
    return "CPU (PyTorch/NumPy fallback)", False, None


def compute_sobel_edge_density(pil_img: Image.Image) -> int:
    """Compute normalized Sobel gradient magnitude score (0..100) using GPU if available."""
    small = pil_img.convert("L").resize((256, 160), Image.Resampling.BILINEAR)
    arr = np.asarray(small, dtype=np.float32) / 255.0

    if HAS_TORCH and torch.cuda.is_available():
        tensor = torch.from_numpy(arr).unsqueeze(0).unsqueeze(0).to("cuda")
        sobel_x = torch.tensor(
            [[-1.0, 0.0, 1.0], [-2.0, 0.0, 2.0], [-1.0, 0.0, 1.0]],
            device="cuda",
        ).view(1, 1, 3, 3)
        sobel_y = torch.tensor(
            [[-1.0, -2.0, -1.0], [0.0, 0.0, 0.0], [1.0, 2.0, 1.0]],
            device="cuda",
        ).view(1, 1, 3, 3)
        gx = F.conv2d(tensor, sobel_x, padding=1)
        gy = F.conv2d(tensor, sobel_y, padding=1)
        mag = torch.sqrt(gx * gx + gy * gy)
        mean_grad = float(mag.mean().item())
    else:
        gx = np.abs(arr[:, 2:] - arr[:, :-2])
        gy = np.abs(arr[2:, :] - arr[:-2, :])
        mean_grad = float(0.5 * (gx.mean() + gy.mean())) * 4.0

    return min(100, int(round(mean_grad * 240.0)))


def encode_png_data_url(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def slice_blueprint_tiles(
    image_bytes: bytes,
    rows: int = 2,
    cols: int = 3,
    overlap: float = 0.08,
) -> dict[str, Any]:
    """Slice a blueprint image into overlapping high-res tiles ranked by Sobel edge density."""
    t0 = time.perf_counter()
    device_name, cuda_available, _ = get_compute_device()

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    if img.width > 2048 or img.height > 1600:
        img.thumbnail((2048, 1600), Image.Resampling.LANCZOS)

    width_px, height_px = img.size

    overview = img.copy()
    overview.thumbnail((1024, 640), Image.Resampling.LANCZOS)
    overview_data_url = encode_png_data_url(overview)

    cell_w = 1.0 / cols
    cell_h = 1.0 / rows
    half_ov_x = overlap * 0.5 * cell_w
    half_ov_y = overlap * 0.5 * cell_h

    tiles: list[dict[str, Any]] = []
    idx = 1

    for row in range(rows):
        for col in range(cols):
            nx1 = max(0.0, col * cell_w - (half_ov_x if col > 0 else 0.0))
            nx2 = min(1.0, (col + 1) * cell_w + (half_ov_x if col < cols - 1 else 0.0))
            ny1 = max(0.0, row * cell_h - (half_ov_y if row > 0 else 0.0))
            ny2 = min(1.0, (row + 1) * cell_h + (half_ov_y if row < rows - 1 else 0.0))

            left = max(0, int(nx1 * width_px))
            top = max(0, int(ny1 * height_px))
            right = min(width_px, max(left + 1, int(nx2 * width_px)))
            bottom = min(height_px, max(top + 1, int(ny2 * height_px)))

            crop = img.crop((left, top, right, bottom))
            edge_score = compute_sobel_edge_density(crop)

            tiles.append(
                {
                    "id": f"T{idx}",
                    "label": f"T{idx} (R{row + 1}C{col + 1})",
                    "row": row,
                    "col": col,
                    "bboxNorm": [
                        round(left / width_px, 4),
                        round(top / height_px, 4),
                        round((right - left) / width_px, 4),
                        round((bottom - top) / height_px, 4),
                    ],
                    "edgeDensityScore": edge_score,
                    "dataUrl": encode_png_data_url(crop),
                    "widthPx": right - left,
                    "heightPx": bottom - top,
                }
            )
            idx += 1

    return {
        "overviewDataUrl": overview_data_url,
        "tiles": tiles,
        "widthPx": width_px,
        "heightPx": height_px,
        "device": device_name,
        "cudaAvailable": cuda_available,
        "tilingMs": int(round((time.perf_counter() - t0) * 1000)),
    }
