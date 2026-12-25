#!/usr/bin/env node
/**
 * Rate limiter CI test suite.
 * Tests fixed-window enforcement, remaining counter, retry-after calculation,
 * key isolation, window expiry reset, and route wiring invariants.
 * Run: npm run test:ratelimit
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${name} — ${err.message}`);
  }
}

// Mirror of src/lib/rateLimit.ts pure fixed-window evaluator for zero-build Node execution
function checkMemoryRateLimit(store, key, limit, windowMs, nowMs = Date.now()) {
  const existing = store.get(key);
  const entry =
    !existing || nowMs >= existing.resetAtMs
      ? { count: 1, resetAtMs: nowMs + windowMs }
      : { count: existing.count + 1, resetAtMs: existing.resetAtMs };

  store.set(key, entry);

  return {
    allowed: entry.count <= limit,
    limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAtMs - nowMs) / 1000)),
    resetAtMs: entry.resetAtMs,
  };
}

function getClientIp(headers) {
  const fwd = headers['x-forwarded-for'];
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers['x-real-ip']?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

console.log('\nRate limiter unit tests:');

test('allows requests up to limit and decrements remaining', () => {
  const store = new Map();
  const r1 = checkMemoryRateLimit(store, 'rl:auth:login:1.2.3.4', 3, 60_000, 1000);
  const r2 = checkMemoryRateLimit(store, 'rl:auth:login:1.2.3.4', 3, 60_000, 2000);
  const r3 = checkMemoryRateLimit(store, 'rl:auth:login:1.2.3.4', 3, 60_000, 3000);
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 2);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 1);
  assert.equal(r3.allowed, true);
  assert.equal(r3.remaining, 0);
});

test('blocks requests past limit with valid retryAfterSeconds', () => {
  const store = new Map();
  for (let i = 0; i < 3; i++) {
    checkMemoryRateLimit(store, 'rl:auth:login:1.2.3.4', 3, 60_000, 1000);
  }
  const blocked = checkMemoryRateLimit(store, 'rl:auth:login:1.2.3.4', 3, 60_000, 11_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 50);
});

test('resets counter cleanly after window expires', () => {
  const store = new Map();
  for (let i = 0; i < 4; i++) {
    checkMemoryRateLimit(store, 'rl:auth:otp:5.6.7.8', 3, 10_000, 1000);
  }
  const afterExpiry = checkMemoryRateLimit(store, 'rl:auth:otp:5.6.7.8', 3, 10_000, 11_001);
  assert.equal(afterExpiry.allowed, true);
  assert.equal(afterExpiry.remaining, 2);
});

test('isolates counters by client key and route bucket', () => {
  const store = new Map();
  for (let i = 0; i < 3; i++) {
    checkMemoryRateLimit(store, 'rl:auth:login:ipA', 3, 60_000, 1000);
  }
  const otherIp = checkMemoryRateLimit(store, 'rl:auth:login:ipB', 3, 60_000, 1000);
  const otherRoute = checkMemoryRateLimit(store, 'rl:geo:search:ipA', 3, 60_000, 1000);
  assert.equal(otherIp.allowed, true);
  assert.equal(otherRoute.allowed, true);
});

test('extracts first IP from x-forwarded-for proxy chain', () => {
  assert.equal(getClientIp({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' }), '203.0.113.10');
  assert.equal(getClientIp({ 'x-real-ip': '198.51.100.2' }), '198.51.100.2');
  assert.equal(getClientIp({}), 'unknown');
});

console.log('\nRate limiter route-wiring checks:');

const rateLimitLib = readFileSync(join(ROOT, 'src/lib/rateLimit.ts'), 'utf8');
test('rateLimit.ts returns 429 with Retry-After and private, no-store', () => {
  assert.ok(rateLimitLib.includes('status: 429'));
  assert.ok(rateLimitLib.includes("'Retry-After'"));
  assert.ok(rateLimitLib.includes("'Cache-Control': 'private, no-store'"));
  assert.ok(rateLimitLib.includes("'X-RateLimit-Limit'"));
  assert.ok(rateLimitLib.includes("'X-RateLimit-Remaining'"));
});

const PROTECTED_ROUTES = [
  'src/app/api/auth/login/route.ts',
  'src/app/api/auth/signup/route.ts',
  'src/app/api/auth/verify-otp/route.ts',
  'src/app/api/auth/resend-otp/route.ts',
  'src/app/api/auth/forgot-password/route.ts',
  'src/app/api/auth/reset-password/route.ts',
  'src/app/api/uploads/land-title/route.ts',
  'src/app/api/uploads/listing-photo/route.ts',
  'src/app/api/listings/route.ts',
  'src/app/api/listings/[id]/threads/route.ts',
  'src/app/api/threads/[id]/route.ts',
  'src/app/api/geo/search/route.ts',
  'src/app/api/geo/reverse/route.ts',
];

for (const rel of PROTECTED_ROUTES) {
  test(`${rel} enforces checkRateLimit + rateLimitResponse`, () => {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    assert.ok(src.includes('checkRateLimit('), 'missing checkRateLimit(');
    assert.ok(src.includes('rateLimitResponse('), 'missing rateLimitResponse(');
  });
}

console.log(`\nRate limit tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
