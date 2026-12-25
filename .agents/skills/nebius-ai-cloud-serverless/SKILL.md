---
name: nebius-ai-cloud-serverless
description: >-
  Use this skill when building, testing, deploying, or troubleshooting the
  containerized GPU tiling and evaluation worker under gpu-worker/ on Nebius AI
  Cloud Serverless AI Jobs and Endpoints.
---

# Nebius AI Cloud Serverless GPU Worker Skill

## Purpose
The `gpu-worker/` service runs GPU-accelerated PyTorch Sobel edge-density scoring, multi-scale blueprint tiling, and batch benchmark evaluation against Nebius Token Factory.

## Files
- `gpu-worker/tiler.py` — PyTorch CUDA/CPU Sobel edge-density analyzer + overlapping multi-scale tiler.
- `gpu-worker/server.py` — FastAPI endpoint exposing `/health`, `/tile`, `/eval`.
- `gpu-worker/eval_harness.py` — Standalone batch evaluator for Serverless AI Jobs (`benchmark_report.json`).
- `gpu-worker/Dockerfile` — Based on `nvidia/cuda:12.8.0-runtime-ubuntu24.04`.
- `gpu-worker/nebius-job.yaml` — Job manifest targeting `gpu-l40s-a` or `gpu-h100-sxm`.
- `gpu-worker/deploy-nebius.ps1` / `deploy-nebius.sh` — Build, push, and launch helpers.

## Local Syntax Verification (Windows)
Always use `py`, never `python`:
```powershell
py -m py_compile gpu-worker/tiler.py gpu-worker/server.py gpu-worker/eval_harness.py
```

## Deploying to Nebius AI Cloud
1. Authenticate with the Nebius CLI (`nebius auth login`) and set your project ID.
2. Build and push the container image to Nebius Container Registry:
   ```powershell
   docker build -t cr.nebius.cloud/<project>/blueprint-auditor-gpu:latest ./gpu-worker
   docker push cr.nebius.cloud/<project>/blueprint-auditor-gpu:latest
   ```
3. Launch the Serverless AI evaluation job:
   ```powershell
   nebius ai job create `
     --name blueprint-auditor-eval `
     --image cr.nebius.cloud/<project>/blueprint-auditor-gpu:latest `
     --container-command python3 `
     --args "eval_harness.py --output /tmp/benchmark_report.json" `
     --platform gpu-l40s-a `
     --preset 1gpu-8vcpu-32gb `
     --timeout 15m
   ```
4. Stream logs:
   ```powershell
   nebius ai logs <JOB_ID>
   ```
5. To wire the live tiling endpoint into Next.js, set `NEBIUS_GPU_WORKER_URL=https://<your-endpoint>` in `.env.local` (leave blank to use the embedded `sharp` fallback tiler).

## Validation
- `GET <NEBIUS_GPU_WORKER_URL>/health` must return `status: "ok"` and report GPU device details when running on Nebius AI Cloud.
- `GET /api/status` in Next.js surfaces `gpuWorkerConfigured` and `gpuWorkerHealth`.
