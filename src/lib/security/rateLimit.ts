/**
 * Sliding-window in-memory IP rate limiter to protect hosted Nebius Token Factory credits
 * on public deployments while allowing generous BYOK and Demo Replay usage.
 */

export type RateLimitBucket = "live_server" | "live_byok" | "demo";

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

const DEFAULT_CONFIGS: Record<RateLimitBucket, RateLimitConfig> = {
  live_server: {
    maxRequests: Number(process.env.LIVE_RATE_LIMIT_MAX || 5),
    windowMs: Number(process.env.LIVE_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  },
  live_byok: {
    maxRequests: 25,
    windowMs: 15 * 60 * 1000,
  },
  demo: {
    maxRequests: 60,
    windowMs: 15 * 60 * 1000,
  },
};

const hitStore = new Map<string, number[]>();

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfterSec: number;
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const vercelIp = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp;
  return "127.0.0.1";
}

export function checkRateLimit(
  ip: string,
  bucket: RateLimitBucket,
  nowMs = Date.now()
): RateLimitDecision {
  const cfg = DEFAULT_CONFIGS[bucket];
  const key = `${bucket}:${ip}`;
  const cutoff = nowMs - cfg.windowMs;

  const existing = hitStore.get(key) ?? [];
  const active = existing.filter((ts) => ts > cutoff);

  // Prevent unbounded growth across long-lived serverless instances
  if (hitStore.size > 2000) {
    for (const [k, list] of hitStore.entries()) {
      const pruned = list.filter((ts) => ts > cutoff);
      if (pruned.length === 0) hitStore.delete(k);
      else hitStore.set(k, pruned);
    }
  }

  if (active.length >= cfg.maxRequests) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + cfg.windowMs - nowMs) / 1000));
    hitStore.set(key, active);
    return {
      allowed: false,
      remaining: 0,
      limit: cfg.maxRequests,
      retryAfterSec,
    };
  }

  active.push(nowMs);
  hitStore.set(key, active);
  return {
    allowed: true,
    remaining: Math.max(0, cfg.maxRequests - active.length),
    limit: cfg.maxRequests,
    retryAfterSec: 0,
  };
}

export function resetRateLimitStoreForTests() {
  hitStore.clear();
}
