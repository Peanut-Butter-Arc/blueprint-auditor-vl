"use client";

import { useState } from "react";
import { ArrowRight, Check, Copy, Cpu, ExternalLink, Server, Terminal, Zap } from "lucide-react";
import type { SystemStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface NebiusArchitectureViewProps {
  status: SystemStatus;
}

const ENV_SNIPPET = `# .env.local — Direct Nebius Token Factory (no third-party routers)
NEBIUS_API_KEY=your_nebius_token_factory_key_here
NEBIUS_BASE_URL=https://api.tokenfactory.nebius.com/v1
NEBIUS_MODEL_LIGHTNING=nvidia/Nemotron-3.5-Lightning
NEBIUS_MODEL_VL=nvidia/Nemotron-3.5-Super-VL
NEBIUS_MODEL_ULTRA=nvidia/Nemotron-3-Ultra-550b-a55b

# Optional: Deployed Nebius AI Cloud Serverless GPU Worker
NEBIUS_GPU_WORKER_URL=https://<your-endpoint>.nebius.cloud`;

const DEPLOY_COMMANDS = `# 1. Build & push NVIDIA CUDA GPU worker container
docker build -t cr.nebius.cloud/<project>/blueprint-auditor-gpu:latest ./gpu-worker
docker push cr.nebius.cloud/<project>/blueprint-auditor-gpu:latest

# 2. Launch Serverless AI evaluation job on Nebius AI Cloud (L40S / H100)
nebius ai job create \\
  --name blueprint-auditor-eval \\
  --image cr.nebius.cloud/<project>/blueprint-auditor-gpu:latest \\
  --container-command python3 \\
  --args "eval_harness.py --output /tmp/benchmark_report.json" \\
  --platform gpu-l40s-a \\
  --preset 1gpu-8vcpu-32gb \\
  --timeout 15m`;

export function NebiusArchitectureView({ status }: NebiusArchitectureViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Architecture Diagram Flow */}
      <div className="rounded-xl border border-[#1E2A42] bg-[#0B1221] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Cpu className="h-4 w-4 text-[#76B900]" />
              Full-Stack NVIDIA Nemotron × Nebius Architecture
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              100% direct inference over{" "}
              <span className="font-mono text-[#7DD3FC]">{status.baseUrl}</span> + containerized
              CUDA Serverless GPU preprocessing on Nebius AI Cloud.
            </p>
          </div>
          <a
            href="https://dev.nebius.com/builders"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#76B900]/45 bg-[#76B900]/12 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#A8F02B] hover:bg-[#76B900]/20"
          >
            Claim $50 Nebius Credits
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          {[
            {
              step: "STEP 1",
              title: "Nebius AI Cloud GPU Worker",
              subtitle: "PyTorch CUDA Sobel Tiler",
              desc: "Computes edge-density maps and slices blueprints into 3×2 overlapping high-res tiles (falls back to local Sharp when offline).",
              accent: "border-[#38BDF8]/40 bg-[#0B1B2E]",
              icon: Server,
            },
            {
              step: "STEP 2",
              title: "Nemotron-3.5-Lightning",
              subtitle: "30B Total · 3B Active",
              desc: "Sub-second structured parsing of BOM CSV lines and regulatory clauses into an explicit verification plan.",
              accent: "border-[#2A3D61] bg-[#0E1729]",
              icon: Zap,
            },
            {
              step: "STEP 3",
              title: "Nemotron-3.5-Super-VL",
              subtitle: "120B MoE · 1M Context",
              desc: "Vision + thinking mode (enable_thinking: true) inspects overview + high-density tiles & calls 6 deterministic math calculators.",
              accent: "border-[#76B900]/60 bg-[#101F12]",
              icon: Cpu,
            },
            {
              step: "STEP 4",
              title: "Nemotron-3-Ultra",
              subtitle: "550B Total · 55B Active",
              desc: "Final compliance arbitration & Engineering Revision Order synthesis whenever critical discrepancies are triggered.",
              accent: "border-purple-500/40 bg-[#161229]",
              icon: Zap,
            },
          ].map((node, i) => {
            const Icon = node.icon;
            return (
              <div key={node.step} className="relative flex items-stretch">
                <div className={cn("flex-1 rounded-xl border p-4", node.accent)}>
                  <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>{node.step}</span>
                    <Icon className="h-3.5 w-3.5 text-slate-300" />
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-white">{node.title}</h3>
                  <div className="mt-0.5 font-mono text-[10px] text-[#7DD3FC]">{node.subtitle}</div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{node.desc}</p>
                </div>
                {i < 3 && (
                  <ArrowRight className="absolute -right-2.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 rounded-full bg-[#070B14] p-0.5 text-[#76B900] md:block" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Endpoint Readiness Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#1E2A42] bg-[#0B1221] p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
              Nebius Token Factory Status
            </h3>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold",
                status.nebiusConfigured
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-300"
              )}
            >
              {status.nebiusConfigured ? "LIVE KEY ACTIVE" : "DEMO REPLAY READY"}
            </span>
          </div>
          <dl className="mt-3 space-y-2 font-mono text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Base URL</dt>
              <dd className="truncate text-[#7DD3FC]">{status.baseUrl}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Tier 1</dt>
              <dd className="truncate text-slate-200">{status.models.lightning}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Tier 2 (VL)</dt>
              <dd className="truncate text-[#A8F02B]">{status.models.vl}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Tier 3</dt>
              <dd className="truncate text-slate-200">{status.models.ultra}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-[#1E2A42] bg-[#0B1221] p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
              Nebius AI Cloud GPU Worker
            </h3>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold",
                status.gpuWorkerConfigured && status.gpuWorkerHealth?.reachable
                  ? "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC]"
                  : "border-slate-600 bg-slate-800 text-slate-300"
              )}
            >
              {status.gpuWorkerConfigured && status.gpuWorkerHealth?.reachable
                ? "GPU ENDPOINT LIVE"
                : "LOCAL SHARP FALLBACK"}
            </span>
          </div>
          <dl className="mt-3 space-y-2 font-mono text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Worker Artifacts</dt>
              <dd className="text-slate-200">gpu-worker/Dockerfile + tiler.py</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Job Preset</dt>
              <dd className="text-[#7DD3FC]">gpu-l40s-a / gpu-h100-sxm</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Endpoint URL</dt>
              <dd className="truncate text-slate-300">
                {status.gpuWorkerUrl || "Not set (embedded Sharp active)"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Device</dt>
              <dd className="text-slate-200">
                {status.gpuWorkerHealth?.device || "CPU fallback (auto-switches on CUDA)"}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Copyable Config & Deploy Commands */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
          <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-3 py-2 font-mono text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5 text-[#76B900]" />
              Activate Live Mode (.env.local)
            </span>
            <button
              type="button"
              onClick={() => copyText("env", ENV_SNIPPET)}
              className="inline-flex items-center gap-1 rounded border border-[#283B5E] px-2 py-0.5 text-[10px] hover:border-[#76B900]"
            >
              {copiedId === "env" ? (
                <>
                  <Check className="h-3 w-3 text-[#76B900]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-slate-300">
            {ENV_SNIPPET}
          </pre>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#1E2A42] bg-[#0B1221]">
          <div className="flex items-center justify-between border-b border-[#182338] bg-[#0D1627] px-3 py-2 font-mono text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5 text-[#38BDF8]" />
              Deploy Serverless GPU Worker
            </span>
            <button
              type="button"
              onClick={() => copyText("deploy", DEPLOY_COMMANDS)}
              className="inline-flex items-center gap-1 rounded border border-[#283B5E] px-2 py-0.5 text-[10px] hover:border-[#38BDF8]"
            >
              {copiedId === "deploy" ? (
                <>
                  <Check className="h-3 w-3 text-[#38BDF8]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-slate-300">
            {DEPLOY_COMMANDS}
          </pre>
        </div>
      </div>
    </div>
  );
}
