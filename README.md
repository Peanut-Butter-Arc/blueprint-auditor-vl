# BlueprintAuditor VL

**Multimodal Engineering Blueprint, BOM & Regulatory Specification Verifier** — built for the **Nebius AI Builder Hackathon** (targeting **Best Use of NVIDIA** & **Top 3 Overall**).

[![CI](https://github.com/Peanut-Butter-Arc/blueprint-auditor-vl/actions/workflows/ci.yml/badge.svg)](https://github.com/Peanut-Butter-Arc/blueprint-auditor-vl/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-76B900.svg)](LICENSE)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black)
![NVIDIA Nemotron](https://img.shields.io/badge/NVIDIA-Nemotron_3.5_Super_VL-76B900)
![Nebius Token Factory](https://img.shields.io/badge/Nebius-Token_Factory-38BDF8)

---

## Why BlueprintAuditor VL?

Engineering teams lose days manually cross-checking electrical single-line diagrams, robotics PCB schematics, and architectural cleanroom plans against Bills of Materials (BOMs) and safety codes (`NEC`, `IEC-61439`, `IPC-2221`, `ASCE 7-22`, `IBC-1005.1`).

Plain OCR pipelines and text-only LLMs fail on technical drawings because they cannot reason over **spatial geometry** (door swing arcs colliding with eyewash stations), **tiny silkscreen labels** (`15 mil / 1 oz Cu` vs `208.6 mil` minimum), or **exact physics formulas** without hallucinating arithmetic.

**BlueprintAuditor VL** solves this by pairing **NVIDIA Nemotron 3.5 Super VL** (native multimodal vision + chain-of-thought reasoning + tool calling + 1M context) inside a **3-Tier NVIDIA Nemotron Cascade** directly over **Nebius Token Factory**, backed by a containerized **Nebius AI Cloud Serverless GPU Worker**.

---

## Architecture — 3-Tier NVIDIA Nemotron Cascade × Nebius

```text
Blueprint (SVG/PNG/JPG) + BOM CSV + Regulatory Clauses
        │
        ▼
┌────────────────────────────────────────────────────────────────┐
│  1. Multi-Scale Overlapping Tiler (3×2 grid, 8% border overlap)│
│     • Deployed on Nebius AI Cloud Serverless GPU (PyTorch CUDA │
│       Sobel edge-density map) -> gpu-worker/                   │
│     • Seamless embedded Sharp fallback when endpoint is unset  │
└────────────────────────────────────────────────────────────────┘
        │
        ▼  Direct OpenAI SDK → https://api.tokenfactory.nebius.com/v1
┌────────────────────────────────────────────────────────────────┐
│  2. nvidia/Nemotron-3.5-Lightning  (30B total / 3B active)     │
│     • Sub-second BOM CSV & regulatory clause structuring       │
└────────────────────────────────────────────────────────────────┘
        │
        ▼  Overview + Top Edge-Density Tiles + enable_thinking: true
┌────────────────────────────────────────────────────────────────┐
│  3. nvidia/Nemotron-3.5-Super-VL  (120B MoE / 12B active)      │
│     • Inspects schematic visuals + streams reasoning_content   │
│     • Native multi-turn tool calling to 6 deterministic tools: │
│       - verify_electrical_load      (NEC 430.250 / 310.16)     │
│       - verify_pcb_trace_ampacity   (IPC-2221 exact formula)   │
│       - verify_capacitor_derating   (50% MLCC policy)          │
│       - verify_structural_floor_load(ASCE 7-22 kN/m²)          │
│       - verify_clearance_dimension  (IEC / IBC / ANSI / NFPA)  │
│       - verify_bom_reconciliation   (qty & USD delta)          │
└────────────────────────────────────────────────────────────────┘
        │
        ▼  Critical Compliance Arbitration
┌────────────────────────────────────────────────────────────────┐
│  4. nvidia/Nemotron-3-Ultra-550b-a55b (550B / 55B active)      │
│     • Final compliance score, disposition & downloadable       │
│       Engineering Revision Order (.md & .json)                 │
└────────────────────────────────────────────────────────────────┘
```

### Direct Nebius Compliance
- Calls **`https://api.tokenfactory.nebius.com/v1`** directly via the official `openai` SDK — zero third-party routers or proxies.
- Includes transparent **Demo Replay Mode** (works immediately without an API key by executing **real** server-side multi-scale tiling and **real** deterministic math calculators) and **Live Nebius Token Factory Mode** (activates automatically when `NEBIUS_API_KEY` is added to `.env.local`).
- Never silently spoofs live API calls: selecting Live mode without `NEBIUS_API_KEY` returns a clear structured error.

---

## Included Authentic Blueprint & Real KiCad Hardware Samples

| Code | Discipline | Verified Engineering Findings |
| :--- | :--- | :--- |
| **`SUMO-4WD-V1`** | Real KiCad PCB | Baseline `86×74 mm` (`6,364 mm²`), `1.50 mm` power & `1.20 mm` motor OK, 3 real `silk_overlap` warnings (`89/100 APPROVED WITH WARNINGS`). |
| **`SUMO-V2-COMPACT`** | Real KiCad 10 PCB | `94×36 mm` (`−46.8%` area), **0 KiCad DRC errors**, yet BlueprintAuditor VL + IPC-2221 catch 2 CRITICAL thermal regressions (`BAT+` & motor nets narrowed to `0.25 mm`) + `0.39 mm/side` buck clearance (`REJECTED`). |
| **`SUMO-V2.1-FIXED`** | Real KiCad 10 PCB | **Closed-loop fix**: uniform `1.50 mm` power netclass, `1.20 mm` motor netclass, zero neckdowns, `Mini-360` buck (`3.39 mm/side` clearance), 0 KiCad 10 DRC errors (`100/100 APPROVED` — JLCPCB Gerbers ready). |
| **`E-402 Rev C`** | Industrial Electrical | `14 AWG` feeder on 15HP 480V motor (NEC 430.22 requires ≥ 26.25 A → `10 AWG`), `38 mm` VFD airflow gap (IEC-61439-4.2 requires `75 mm`), 4 SPDs drawn vs 2 in BOM (`+$370` delta), `6 AWG` ground bus (`VERIFIED`). |
| **`PCB-NV-209 Rev B`** | Hardware / Robotics PCB | `15 mil / 1 oz Cu` trace carrying 8 A to Jetson Orin header (`IPC-2221` requires `208.6 mil` @ ΔT=10°C — 6.7× overloaded), `25 V` MLCC caps on `24 V` rail (4% vs 50% derating), missing `R14` 120Ω CAN-FD termination resistor, `U2` 3.3V LDO cap (`VERIFIED`). |
| **`A-108 Rev D`** | Architectural / Safety | `Skid-B2` 3,400 kg on 5.28 m² (`6.31 kN/m²` vs `4.8 kN/m²` mezzanine slab limit), `880 mm` exit corridor (IBC-1005.1 requires `1,118 mm`), outward airlock door colliding with eyewash `EW-01` (ANSI Z358.1 `915 mm`), `FE-01` extinguisher (`VERIFIED`). |

### Zero-Friction Custom Uploads & Interactive Tools
- **Drop a standalone `.kicad_pcb` (Zero PNG Required):** Pure-TypeScript S-expression parser + vector SVG renderer displays Top/Bottom copper tracks, pads, vias, and `Edge.Cuts` natively on Vercel and runs instant deterministic IPC-2221 + DRC + BOM auditing even without an API key.
- **Interactive "What-If" IPC-2221 Simulator + KiCad Netclass Patch Exporter:** Toggle `1 oz Cu ↔ 2 oz Cu` and `ΔT 10 °C ↔ 20 °C` live inside every trace finding card and click **Download KiCad Netclass Patch (.json)** to export exact `.kicad_pro` `net_settings` rules.
- **Browser Multi-Page PDF Schematic & Datasheet Ingestion:** Powered by `pdfjs-dist` in the browser (zero server binaries) to select and rasterize schematic PDF pages and extract engineering rules from datasheet PDFs.
- **Public Credit Protection:** Sliding-window per-IP rate limiting on `/api/audit/stream` + session-memory-only **Bring Your Own Nebius Key (BYOK)** so judges can test Live Nebius safely on the public URL.

---

## Quickstart (Local)

### 1. Install & Run (Demo Replay works immediately)
```bash
pnpm install
pnpm dev
```
Open `http://localhost:3000`, pick any blueprint (`E-402`, `PCB-NV-209`, or `A-108`), and click **Run Nemotron Audit**.

### 2. Enable Live Nebius Token Factory Mode
1. Claim free credits at the [Nebius Builder Program](https://dev.nebius.com/builders).
2. Copy `.env.example` to `.env.local` and set your key:
```bash
NEBIUS_API_KEY=your_nebius_token_factory_key
NEBIUS_BASE_URL=https://api.tokenfactory.nebius.com/v1
NEBIUS_MODEL_LIGHTNING=nvidia/Nemotron-3.5-Lightning
NEBIUS_MODEL_VL=nvidia/Nemotron-3.5-Super-VL
NEBIUS_MODEL_ULTRA=nvidia/Nemotron-3-Ultra-550b-a55b
```
3. Restart `pnpm dev` — the header badge switches to **Token Factory: Connected** and defaults to **Live Nebius**.

### 3. Deploy the Nebius AI Cloud Serverless GPU Worker (`gpu-worker/`)
```bash
docker build -t cr.nebius.cloud/<PROJECT_ID>/blueprint-auditor-gpu:latest ./gpu-worker
docker push cr.nebius.cloud/<PROJECT_ID>/blueprint-auditor-gpu:latest

nebius ai job create \
  --name blueprint-auditor-eval \
  --image cr.nebius.cloud/<PROJECT_ID>/blueprint-auditor-gpu:latest \
  --container-command python3 \
  --args "eval_harness.py --output /tmp/benchmark_report.json" \
  --platform gpu-l40s-a \
  --preset 1gpu-8vcpu-32gb \
  --timeout 15m
```
Helper scripts are included at `gpu-worker/deploy-nebius.ps1` (Windows PowerShell) and `gpu-worker/deploy-nebius.sh` (Linux/macOS). Optionally deploy `server.py` as a Nebius Serverless AI Endpoint and set `NEBIUS_GPU_WORKER_URL` in `.env.local` to offload Sobel edge-density tiling to NVIDIA GPUs.

---

## Reproducible Benchmarks

| Pipeline Architecture | Model(s) on Nebius Token Factory | Precision | Recall | Tool-Verified Math | Latency | Cost / Sheet |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Monolithic Reasoning | `Nemotron-3-Ultra` (550B / 55B act.) | 91.2% | 88.9% | 0% | 19.40 s | `$0.0156` |
| Single-Stage Multimodal | `Nemotron-3.5-Super-VL` (120B / 12B act.) | 89.4% | 91.7% | 75% | 8.60 s | `$0.0054` |
| **3-Tier Nemotron Cascade (Ours)** | **Lightning → Super-VL + Tools → Ultra** | **100.0%** | **100.0%** | **100%** | **7.04 s** | **`$0.0049`** |

Run the live reproducible check from the **Benchmark Lab** tab (`POST /api/benchmarks`) or via `gpu-worker/eval_harness.py`.

---

## Automated CI & Updates

- **CI (`.github/workflows/ci.yml`):** Runs on every push/PR to `main` — Next.js `lint`, `typecheck`, `test`, `build`, plus Python `py_compile` & manifest checks for `gpu-worker/`.
- **Dependabot (`.github/dependabot.yml`):** Weekly dependency updates across `npm` (`/`), `pip` (`/gpu-worker`), `docker` (`/gpu-worker`), and `github-actions` (`/`).
- **Auto-Merge (`.github/workflows/dependabot-automerge.yml`):** Approves and enables squash auto-merge on green `minor`/`patch` Dependabot PRs.
- **GPU Worker Image (`.github/workflows/gpu-worker-image.yml`):** Builds and publishes the CUDA worker container to `ghcr.io/peanut-butter-arc/blueprint-auditor-gpu` when `gpu-worker/**` changes on `main`.

---

## Verification

```bash
pnpm test           # Unit tests: 6 math tools, 3-blueprint Sharp tiling, SSE cascade stream
pnpm typecheck      # Strict TypeScript check
pnpm build          # Next.js 15 production build
py -m py_compile gpu-worker/tiler.py gpu-worker/server.py gpu-worker/eval_harness.py
```

## License

Released under the [MIT License](LICENSE).
