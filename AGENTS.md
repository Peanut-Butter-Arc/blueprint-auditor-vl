# BlueprintAuditor VL — Agent & Developer Conventions

## Mission
**BlueprintAuditor VL** is a multimodal engineering blueprint, Bill of Materials (BOM), and regulatory specification verifier built for the **Nebius AI Builder Hackathon** (targeting **Best Use of NVIDIA** + **Top 3 Overall**).

It orchestrates a **3-Tier NVIDIA Nemotron Cascade** directly over **Nebius Token Factory**:
1. `nvidia/Nemotron-3.5-Lightning` (30B total / 3B active) — Fast BOM CSV & spec clause structuring.
2. `nvidia/Nemotron-3.5-Super-VL` (120B total / 12B active, 1M context, `enable_thinking: true`) — Multimodal vision inspection across overview + high-res overlapping tiles + native function calling to deterministic engineering calculators.
3. `nvidia/Nemotron-3-Ultra-550b-a55b` (550B total / 55B active) — Critical compliance arbitration & Engineering Revision Order (ERO) generation.

Paired with a containerized **Nebius AI Cloud Serverless GPU Worker** (`gpu-worker/`) for CUDA-accelerated Sobel edge-density scoring, multi-scale tiling, and reproducible batch benchmarking.

## Hard Hackathon Rules
- **Direct Nebius calls only:** Always point the OpenAI SDK directly at `https://api.tokenfactory.nebius.com/v1` (env `NEBIUS_BASE_URL`). Never route through OpenRouter or any third-party proxy.
- **No silent spoofing:** If the user selects `Live Nebius Token Factory` mode without a configured `NEBIUS_API_KEY`, return a clear structured error instructing them to configure `.env.local` or switch to `Demo Replay` mode.
- **Transparent Demo Replay Mode:** Demo mode runs REAL server-side multi-scale tiling (`sharp` or remote Nebius GPU worker) and REAL deterministic math calculators (`src/lib/engineering/tools.ts`). Only the LLM token stream is replayed when no API key is present.
- **OSI License:** Keep `LICENSE` (MIT) at the repository root.

## Environment Rules (Windows PowerShell 5.1)
- Do **not** use `&&` or `||` in PowerShell commands; separate commands with `;` and check `$LASTEXITCODE`.
- Always invoke Python using `py` (Python 3.14+), **never** `python` (which resolves to the Microsoft Store stub).
- Keep all project files inside the repository root; quote paths containing spaces.

## Key Paths
- `src/lib/types.ts` — Shared TypeScript interfaces & SSE event contracts.
- `src/lib/engineering/tools.ts` — Deterministic physics/code calculators (NEC, IPC-2221, derating, structural, clearance, BOM).
- `src/lib/blueprint/samples/` — 3 high-resolution CAD vector blueprints (`E-402`, `PCB-NV-209`, `A-108`) with pixel-accurate normalized bounding boxes.
- `src/lib/blueprint/tiler.ts` — Multi-scale `3x2` overlapping tiler (calls `NEBIUS_GPU_WORKER_URL` if set, falls back to local `sharp`).
- `src/lib/nebius/client.ts` & `src/lib/nebius/cascade.ts` — Direct Nebius Token Factory client, live tool-calling cascade, and demo replay runner.
- `src/app/api/` — Next.js App Router API endpoints (`/status`, `/blueprints`, `/tiles`, `/audit/stream`, `/benchmarks`).
- `src/components/` — Dark-mode CAD Drafting & NVIDIA Telemetry Workbench UI.
- `gpu-worker/` — Nebius AI Cloud Serverless GPU Worker (`Dockerfile`, `tiler.py`, `server.py`, `eval_harness.py`, `nebius-job.yaml`).

## Verification Commands
- Unit & pipeline tests: `npm test`
- Type check: `npx tsc --noEmit`
- Production build: `npm run build`
- Python worker syntax check: `py -m py_compile gpu-worker/tiler.py gpu-worker/server.py gpu-worker/eval_harness.py`
