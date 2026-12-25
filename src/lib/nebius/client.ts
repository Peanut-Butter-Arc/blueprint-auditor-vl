import OpenAI from "openai";
import type { SystemStatus } from "@/lib/types";

export const DEFAULT_NEBIUS_BASE_URL = "https://api.tokenfactory.nebius.com/v1";

export const NEMOTRON_MODELS = {
  lightning: {
    id: () => process.env.NEBIUS_MODEL_LIGHTNING?.trim() || "nvidia/Nemotron-3.5-Lightning",
    totalParamsB: 30,
    activeParamsB: 3,
    inputCostPer1M: 0.06,
    outputCostPer1M: 0.24,
  },
  super_vl: {
    id: () => process.env.NEBIUS_MODEL_VL?.trim() || "nvidia/Nemotron-3.5-Super-VL",
    totalParamsB: 120,
    activeParamsB: 12,
    inputCostPer1M: 0.25,
    outputCostPer1M: 0.75,
  },
  ultra: {
    id: () => process.env.NEBIUS_MODEL_ULTRA?.trim() || "nvidia/Nemotron-3-Ultra-550b-a55b",
    totalParamsB: 550,
    activeParamsB: 55,
    inputCostPer1M: 0.9,
    outputCostPer1M: 2.4,
  },
} as const;

export function getNebiusConfig() {
  const apiKey = process.env.NEBIUS_API_KEY?.trim() || "";
  const baseUrl = process.env.NEBIUS_BASE_URL?.trim() || DEFAULT_NEBIUS_BASE_URL;
  const gpuWorkerUrl = process.env.NEBIUS_GPU_WORKER_URL?.trim() || "";

  return {
    apiKey,
    nebiusConfigured: apiKey.length > 0,
    baseUrl,
    gpuWorkerUrl,
    gpuWorkerConfigured: gpuWorkerUrl.length > 0,
    models: {
      lightning: NEMOTRON_MODELS.lightning.id(),
      vl: NEMOTRON_MODELS.super_vl.id(),
      ultra: NEMOTRON_MODELS.ultra.id(),
    },
  };
}

export function createNebiusClient(overrideApiKey?: string): OpenAI {
  const cfg = getNebiusConfig();
  const effectiveKey = overrideApiKey?.trim() || cfg.apiKey;
  if (!effectiveKey) {
    throw new Error(
      "NEBIUS_API_KEY is not configured. Add it to .env.local (sign up at https://dev.nebius.com/builders), paste a session-only BYOK key, or switch to Demo Replay Mode."
    );
  }
  return new OpenAI({
    baseURL: cfg.baseUrl,
    apiKey: effectiveKey,
  });
}

export function estimateStageCostUsd(
  stage: keyof typeof NEMOTRON_MODELS,
  promptTokens: number,
  outputAndThinkingTokens: number
): number {
  const m = NEMOTRON_MODELS[stage];
  const cost =
    (promptTokens / 1_000_000) * m.inputCostPer1M +
    (outputAndThinkingTokens / 1_000_000) * m.outputCostPer1M;
  return Number(cost.toFixed(6));
}

export async function getSystemStatus(checkWorker = true): Promise<SystemStatus> {
  const cfg = getNebiusConfig();
  const status: SystemStatus = {
    nebiusConfigured: cfg.nebiusConfigured,
    baseUrl: cfg.baseUrl,
    models: cfg.models,
    gpuWorkerConfigured: cfg.gpuWorkerConfigured,
    gpuWorkerUrl: cfg.gpuWorkerConfigured ? cfg.gpuWorkerUrl : undefined,
  };

  if (checkWorker && cfg.gpuWorkerConfigured) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`${cfg.gpuWorkerUrl.replace(/\/$/, "")}/health`, {
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          device?: string;
          cudaAvailable?: boolean;
          vramGb?: number;
        };
        status.gpuWorkerHealth = {
          reachable: true,
          device: data.device,
          cudaAvailable: data.cudaAvailable,
          vramGb: data.vramGb,
        };
      } else {
        status.gpuWorkerHealth = {
          reachable: false,
          error: `HTTP ${res.status}`,
        };
      }
    } catch (err) {
      status.gpuWorkerHealth = {
        reachable: false,
        error: err instanceof Error ? err.message : "Unreachable",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return status;
}
