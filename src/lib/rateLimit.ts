import { NextRequest, NextResponse } from 'next/server';
import { LRUCache } from 'lru-cache';
import { redis, isRedisAvailable } from '@/lib/redis';

export interface RateLimitOptions {
  /** Logical bucket name (e.g. "auth:login", "geo:search"). */
  name: string;
  /** Max requests allowed per window. */
  limit: number;
  /** Window duration in milliseconds. */
  windowMs: number;
  /** Optional override / suffix (e.g. user.id or normalized email) combined with client IP. */
  keySuffix?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtMs: number;
}

interface CounterEntry {
  count: number;
  resetAtMs: number;
}

const globalForLimiter = globalThis as unknown as {
  kvRateLimitCache?: LRUCache<string, CounterEntry>;
};

const memoryStore =
  globalForLimiter.kvRateLimitCache ??
  new LRUCache<string, CounterEntry>({
    max: 10_000,
  });

if (process.env.NODE_ENV !== 'production') {
  globalForLimiter.kvRateLimitCache = memoryStore;
}

export function getClientIp(req: Request | NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

/**
 * Pure in-memory fixed-window evaluator (exported for unit tests & L1 fallback).
 */
export function checkMemoryRateLimit(
  store: Map<string, CounterEntry> | LRUCache<string, CounterEntry>,
  key: string,
  limit: number,
  windowMs: number,
  nowMs = Date.now()
): RateLimitResult {
  const existing = store.get(key);
  let entry: CounterEntry;

  if (!existing || nowMs >= existing.resetAtMs) {
    entry = { count: 1, resetAtMs: nowMs + windowMs };
  } else {
    entry = { count: existing.count + 1, resetAtMs: existing.resetAtMs };
  }

  store.set(key, entry);

  const allowed = entry.count <= limit;
  const remaining = Math.max(0, limit - entry.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAtMs - nowMs) / 1000));

  return {
    allowed,
    limit,
    remaining,
    retryAfterSeconds,
    resetAtMs: entry.resetAtMs,
  };
}

/**
 * Distributed-ready rate limiter: uses Redis (INCR + PEXPIRE) when ready,
 * otherwise falls back transparently to a bounded in-memory LRU store.
 * Fails open on unexpected Redis errors so legit traffic is never blocked.
 */
export async function checkRateLimit(
  req: Request | NextRequest,
  opts: RateLimitOptions
): Promise<RateLimitResult> {
  const ip = getClientIp(req);
  const key = `rl:${opts.name}:${ip}${opts.keySuffix ? `:${opts.keySuffix}` : ''}`;

  if (isRedisAvailable && redis && redis.status === 'ready') {
    try {
      const count = await redis.incr(key);
      let ttlMs = opts.windowMs;

      if (count === 1) {
        await redis.pexpire(key, opts.windowMs);
      } else {
        const existingTtl = await redis.pttl(key);
        if (existingTtl > 0) {
          ttlMs = existingTtl;
        } else {
          // Repair key missing expiry defensively
          await redis.pexpire(key, opts.windowMs);
        }
      }

      const nowMs = Date.now();
      return {
        allowed: count <= opts.limit,
        limit: opts.limit,
        remaining: Math.max(0, opts.limit - count),
        retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)),
        resetAtMs: nowMs + ttlMs,
      };
    } catch {
      // Fall through to L1 memory limiter on transient Redis errors
    }
  }

  return checkMemoryRateLimit(memoryStore, key, opts.limit, opts.windowMs);
}

/**
 * Standard 429 JSON response with Retry-After, X-RateLimit-* and no-store headers.
 */
export function rateLimitResponse(
  result: RateLimitResult,
  message = 'Too many requests. Please wait a moment and try again.'
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        'Cache-Control': 'private, no-store',
        'Retry-After': String(result.retryAfterSeconds),
        'X-RateLimit-Limit': String(result.limit),
        'X-RateLimit-Remaining': String(result.remaining),
        'X-RateLimit-Reset': String(Math.ceil(result.resetAtMs / 1000)),
      },
    }
  );
}
