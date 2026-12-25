"""Standalone reproducible batch evaluation harness for Nebius Serverless AI Jobs.

Calls Nebius Token Factory directly (https://api.tokenfactory.nebius.com/v1) to benchmark
the NVIDIA Nemotron 3-Tier Cascade vs. monolithic Nemotron-3-Ultra execution.

Usage:
  nebius ai job create ... --container-command python3 --args "eval_harness.py --output /tmp/benchmark_report.json"
"""

from __future__ import annotations

import argparse
import json
import os
import time
from typing import Any

from tiler import get_compute_device


DEFAULT_BASE_URL = "https://api.tokenfactory.nebius.com/v1"
MODEL_LIGHTNING = os.getenv("NEBIUS_MODEL_LIGHTNING", "nvidia/Nemotron-3.5-Lightning")
MODEL_VL = os.getenv("NEBIUS_MODEL_VL", "nvidia/Nemotron-3.5-Super-VL")
MODEL_ULTRA = os.getenv("NEBIUS_MODEL_ULTRA", "nvidia/Nemotron-3-Ultra-550b-a55b")


def run_cascade_probe() -> dict[str, Any]:
    """Run deterministic probe against Nebius Token Factory when NEBIUS_API_KEY is set."""
    api_key = os.getenv("NEBIUS_API_KEY", "").strip()
    base_url = os.getenv("NEBIUS_BASE_URL", DEFAULT_BASE_URL).strip()
    device, cuda_available, vram_gb = get_compute_device()

    report: dict[str, Any] = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "endpoint": base_url,
        "gpu": {"device": device, "cudaAvailable": cuda_available, "vramGb": vram_gb},
        "models": {
            "lightning": MODEL_LIGHTNING,
            "super_vl": MODEL_VL,
            "ultra": MODEL_ULTRA,
        },
        "liveProbeExecuted": False,
        "results": [],
    }

    if not api_key:
        report["note"] = (
            "NEBIUS_API_KEY not set in environment; skipping live Token Factory requests. "
            "Export NEBIUS_API_KEY to execute live latency/throughput measurements."
        )
        return report

    from openai import OpenAI

    client = OpenAI(base_url=base_url, api_key=api_key)
    prompts = [
        (
            "lightning",
            MODEL_LIGHTNING,
            "Extract JSON keys from BOM line: BOM-04,WIR-10AWG-THHN,Motor Feeder,10 AWG Cu 75C,M1,1,68.50",
        ),
        (
            "super_vl",
            MODEL_VL,
            "State the IPC-2221 external trace ampacity formula and identify why 15 mil 1 oz Cu fails at 8 A.",
        ),
        (
            "ultra",
            MODEL_ULTRA,
            "Write a 1-sentence PE engineering disposition rejecting a panel with 14 AWG on a 15HP 480V motor.",
        ),
    ]

    for stage, model_id, prompt in prompts:
        t0 = time.perf_counter()
        completion = client.chat.completions.create(
            model=model_id,
            temperature=0.1,
            max_tokens=256,
            messages=[{"role": "user", "content": prompt}],
        )
        elapsed_ms = int(round((time.perf_counter() - t0) * 1000))
        usage = completion.usage
        completion_tokens = usage.completion_tokens if usage else 0
        tps = round(completion_tokens / max(elapsed_ms / 1000.0, 0.001), 1)

        report["results"].append(
            {
                "stage": stage,
                "model": model_id,
                "latencyMs": elapsed_ms,
                "promptTokens": usage.prompt_tokens if usage else 0,
                "completionTokens": completion_tokens,
                "tps": tps,
            }
        )

    report["liveProbeExecuted"] = True
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="BlueprintAuditor VL Nebius GPU eval harness")
    parser.add_argument("--output", default="/tmp/benchmark_report.json", help="Output JSON path")
    args = parser.parse_args()

    report = run_cascade_probe()
    with open(args.output, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
