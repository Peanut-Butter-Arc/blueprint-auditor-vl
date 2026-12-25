---
name: hackathon-submission-qa
description: >-
  Use this skill when preparing, auditing, or finalizing the BlueprintAuditor VL
  submission for the Nebius AI Builder Hackathon (Best Use of NVIDIA and Overall).
---

# Nebius AI Builder Hackathon — Submission QA Checklist

## Official Requirements
- [ ] Core inference calls `https://api.tokenfactory.nebius.com/v1` directly (no OpenRouter or proxy).
- [ ] Core GPU compute artifact included & deployable on Nebius AI Cloud (`gpu-worker/`).
- [ ] Meaningful use of **NVIDIA Nemotron** models (`Nemotron-3.5-Super-VL`, `Nemotron-3.5-Lightning`, `Nemotron-3-Ultra-550b-a55b`).
- [ ] Public GitHub/GitLab/Bitbucket repo with OSI-approved `LICENSE` (MIT) at repository root.
- [ ] Clear `README.md` with setup, Nebius Token Factory + AI Cloud docs, and reproducible benchmark instructions.
- [ ] Live hosted URL accessible through end of judging (e.g., Vercel) OR clear local run instructions.
- [ ] YouTube demo video (<= 3 minutes) with voiceover explaining Nebius Token Factory + Nebius AI Cloud + NVIDIA Nemotron usage.
- [ ] Partner checkbox selected on Devpost: **NVIDIA**.

## 3-Minute Demo Video Script Structure
1. **0:00–0:25 (Hook & Problem):** Show `E-402` Industrial Motor Panel & explain why OCR/text LLMs miss spatial clearances, wire callouts, and BOM mismatches.
2. **0:25–1:05 (Live Audit Walkthrough):** Run Nemotron 3-Tier Cascade; show real-time `Lightning -> Super-VL (thinking + tool calling) -> Ultra` pipeline, tile overlays (`T1..T6`), NEC/IEC calculation proof cards, and clickable bounding boxes.
3. **1:05–1:45 (Second Blueprint — PCB):** Switch to `PCB-NV-209` Edge AI Jetson Carrier PCB; highlight IPC-2221 8A trace ampacity violation and 25V/24V capacitor derating catch.
4. **1:45–2:20 (Benchmark Lab & Architecture):** Show quantitative cost/latency/recall win of the 3-tier cascade vs. monolithic model + direct Nebius Token Factory & Serverless GPU worker deployment.
5. **2:20–2:55 (Custom Upload & Export):** Show custom blueprint upload flow + exported Engineering Revision Order (`.md` / `.json`).

## Technical QA Checks Before Submitting
1. Run `npm test` — all math, tiling, and cascade stream tests pass.
2. Run `npx tsc --noEmit` and `npm run build` — zero errors.
3. Run `py -m py_compile gpu-worker/tiler.py gpu-worker/server.py gpu-worker/eval_harness.py`.
4. Audit the live app in Chrome DevTools: zero console errors, zero failed network requests, responsive layout, clean bounding box alignment across all 3 blueprints (`E-402`, `PCB-NV-209`, `A-108`).
5. Confirm `.env.local` is gitignored and no API keys appear in `git diff` or commit history.
