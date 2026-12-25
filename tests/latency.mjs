#!/usr/bin/env node
/**
 * Latency probe — catches "0.3 KB request taking 1.3 s" regressions.
 *
 * For each hot endpoint it measures:
 *   - cold request (first hit after deploy / scale-to-zero — reported, never budgeted)
 *   - N warm requests: TTFB (headers), total (body read), payload bytes, status
 *   - p50 / p95 / max and budget check (p95)
 * It also fires a small concurrent burst (what a page load does) and budgets
 * the wall time for the whole burst.
 *
 * Usage:
 *   npm run test:latency
 *   LATENCY_BASE_URL=https://your-app.vercel.app npm run test:latency
 *   LATENCY_SAMPLES=9 npm run test:latency
 *   node tests/latency.mjs --json > latency.json
 *
 * Env:
 *   LATENCY_BASE_URL          target (default http://localhost:3000)
 *   LATENCY_SAMPLES           warm samples per endpoint (default 7)
 *   LATENCY_STRICT            1 = exit non-zero if target unreachable (for CI)
 *   LATENCY_EXPECT_REGION     expected Vercel function region for API routes (default icn1; '' disables)
 *   LATENCY_SPIKE_MS          min sample time treated as a retryable spike (default 1000)
 *   LATENCY_BUDGET_API_MS     p95 budget for tiny JSON APIs (default 700)
 *   LATENCY_BUDGET_PAGE_MS    p95 budget for HTML pages (default 1500)
 *   LATENCY_BUDGET_BURST_MS   wall-time budget for the concurrent burst (default 2000)
 *   LATENCY_BURST             number of concurrent requests in the burst (default 6)
 *   LATENCY_COLD_FLAG_MS      cold request above this is called out (default 1000)
 *   LATENCY_TIMEOUT_MS        per-request timeout (default 15000)
 */
const BASE = (process.env.LATENCY_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const SAMPLES = Math.max(1, Number(process.env.LATENCY_SAMPLES || 7));
const TIMEOUT_MS = Number(process.env.LATENCY_TIMEOUT_MS || 15000);
const STRICT = process.env.LATENCY_STRICT === '1';
const JSON_OUT = process.argv.includes('--json');
const COLD_FLAG_MS = Number(process.env.LATENCY_COLD_FLAG_MS || 1000);
const EXPECT_REGION = process.env.LATENCY_EXPECT_REGION ?? 'icn1';
const SPIKE_MS = Number(process.env.LATENCY_SPIKE_MS || 1000);
// CDN cache behaves like a fresh visitor by default (Node fetch has no local
// cache). Set LATENCY_BYPASS_CACHE=1 to force origin (Cache-Control: no-cache).
const BYPASS_CACHE = process.env.LATENCY_BYPASS_CACHE === '1';
const BURST_COUNT = Math.max(2, Number(process.env.LATENCY_BURST || 6));
const BURST_BUDGET_MS = Number(process.env.LATENCY_BUDGET_BURST_MS || 2000);
const BUDGET = {
  api: Number(process.env.LATENCY_BUDGET_API_MS || 700),
  page: Number(process.env.LATENCY_BUDGET_PAGE_MS || 1500),
};

const ENDPOINTS = [
  { id: 'landing', label: 'landing page (/)', path: '/', accept: [200], tier: 'page' },
  { id: 'parcels-page', label: 'marketplace (/parcels)', path: '/parcels', accept: [200], tier: 'page' },
  { id: 'converter-page', label: 'unit converter (/converter)', path: '/converter', accept: [200], tier: 'page' },
  { id: 'login-page', label: 'login page (/login)', path: '/login', accept: [200], tier: 'page' },
  { id: 'signup-page', label: 'signup page (/signup)', path: '/signup', accept: [200], tier: 'page' },
  { id: 'stats', label: '/api/stats — tiny JSON (landing fetch)', path: '/api/stats', accept: [200], tier: 'api' },
  { id: 'parcels-api', label: '/api/parcels — public verified JSON', path: '/api/parcels', accept: [200], tier: 'api' },
  { id: 'geo-search', label: '/api/geo/search?q=kathmandu — cached geo', path: '/api/geo/search?q=kathmandu', accept: [200], tier: 'api' },
  { id: 'me', label: '/api/auth/me — tiny 401 JSON', path: '/api/auth/me', accept: [401], tier: 'api' },
  { id: 'listings', label: '/api/listings — 401 JSON', path: '/api/listings', accept: [401], tier: 'api' },
];

const fmtMs = (ms) => (ms == null ? '—' : `${Math.round(ms)}ms`);
const fmtBytes = (b) => (b == null ? '—' : b < 1024 ? `${b} B` : `${(b / 1024).toFixed(1)} KB`);

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function summarize(sorted) {
  if (!sorted.length) return { min: null, p50: null, p95: null, max: null };
  return {
    min: sorted[0],
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    max: sorted[sorted.length - 1],
  };
}

async function probe(path) {
  const started = performance.now();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: 'GET',
      headers: {
        'user-agent': 'KittaVerified-latency-probe/1.0',
        ...(BYPASS_CACHE ? { 'cache-control': 'no-cache', pragma: 'no-cache' } : {}),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    return { ok: false, error: err?.cause?.message || err?.message || 'network error' };
  }
  const ttfb = performance.now() - started;
  let body;
  try {
    body = await res.text();
  } catch (err) {
    return { ok: false, status: res.status, error: err?.message || 'body read failed' };
  }
  return {
    ok: true,
    status: res.status,
    ttfb,
    total: performance.now() - started,
    bytes: Buffer.byteLength(body),
    cacheControl: res.headers.get('cache-control') || '',
    age: res.headers.get('age'),
    // Vercel diagnostics: x-vercel-id = "<edge-pop>::<function-region>::<id>"
    vercelId: res.headers.get('x-vercel-id') || '',
    vercelCache: res.headers.get('x-vercel-cache') || '',
  };
}

/** Function region from Vercel's x-vercel-id header ('' when not on Vercel).
 *  API responses use "<edge>::<region>::<id>"; static responses omit the
 *  region segment ("<edge>::<id>"), so require all three parts. */
function regionOf(sample) {
  const parts = (sample?.vercelId || '').split('::');
  return parts.length >= 3 ? parts[1] : '';
}

const failures = [];
const results = [];
let networkDown = null;

for (const ep of ENDPOINTS) {
  const cold = await probe(ep.path);
  // First endpoint unreachable → target is not running. Stop and report.
  if (!cold.ok && cold.status === undefined && results.length === 0) {
    networkDown = cold.error;
    break;
  }

  const warm = [];
  for (let i = 0; i < SAMPLES; i++) {
    warm.push(await probe(ep.path));
  }

  // Robustness: a single network blip in a small sample set shouldn't fail a
  // route (with n=7, p95 is literally the max). Re-probe samples above
  // max(LATENCY_SPIKE_MS, 3× median); a fast retry marks it a transient spike
  // and replaces it — a slow retry keeps the failure. Both are reported.
  const outliers = [];
  if (warm.length >= 3) {
    const sorted = warm.filter((r) => r.ok).map((r) => r.ttfb).sort((a, b) => a - b);
    const median = percentile(sorted, 50);
    const spikeThreshold = Math.max(SPIKE_MS, (median ?? 0) * 3);
    for (let i = 0; i < warm.length; i++) {
      if (!warm[i].ok || warm[i].ttfb <= spikeThreshold) continue;
      const retry = await probe(ep.path);
      if (retry.ok && retry.ttfb <= spikeThreshold) {
        outliers.push({ spikeMs: warm[i].ttfb, retryMs: retry.ttfb, kept: false });
        warm[i] = { ...retry, retriedFrom: warm[i].ttfb };
      } else {
        outliers.push({ spikeMs: warm[i].ttfb, retryMs: retry.ok ? retry.ttfb : null, kept: true });
      }
    }
  }

  const okSamples = warm.filter((r) => r.ok);
  const errors = warm.filter((r) => !r.ok);
  const badStatus = okSamples.filter((r) => !ep.accept.includes(r.status));
  const ttfb = summarize(okSamples.map((r) => r.ttfb).sort((a, b) => a - b));
  const total = summarize(okSamples.map((r) => r.total).sort((a, b) => a - b));
  const bytes = okSamples[okSamples.length - 1]?.bytes ?? cold.bytes ?? null;
  const budget = BUDGET[ep.tier];
  const region = okSamples.map(regionOf).find(Boolean) || '';
  const cache = okSamples[okSamples.length - 1]?.vercelCache || '';
  const regionMismatch = ep.tier === 'api' && region !== '' && EXPECT_REGION !== '' && region !== EXPECT_REGION;

  const coldOk = cold.ok && ep.accept.includes(cold.status);
  const pass =
    coldOk &&
    errors.length === 0 &&
    badStatus.length === 0 &&
    !regionMismatch &&
    ttfb.p95 !== null &&
    ttfb.p95 <= budget;

  if (!coldOk) failures.push(`${ep.label}: cold request unexpected (${cold.ok ? `status ${cold.status}` : cold.error})`);
  if (errors.length) failures.push(`${ep.label}: ${errors.length}/${SAMPLES} warm requests failed`);
  if (badStatus.length) failures.push(`${ep.label}: unexpected status ${badStatus.map((r) => r.status).join(', ')}`);
  if (regionMismatch) failures.push(`${ep.label}: served from region '${region}', expected '${EXPECT_REGION}'`);
  if (ttfb.p95 !== null && ttfb.p95 > budget) {
    const keptSpikes = outliers.filter((o) => o.kept);
    const retriedFast = outliers.filter((o) => !o.kept).length;
    failures.push(
      `${ep.label}: warm p95 TTFB ${fmtMs(ttfb.p95)} over budget ${budget}ms` +
        (keptSpikes.length ? ` (${keptSpikes.length} slow spike(s) persisted on retry)` : '') +
        (retriedFast ? ` (${retriedFast} transient spike(s) already retried fast)` : '')
    );
  }

  results.push({
    id: ep.id,
    label: ep.label,
    tier: ep.tier,
    budgetP95: budget,
    accept: ep.accept,
    cold: { ok: cold.ok, status: cold.status, ttfb: cold.ttfb ?? null, bytes: cold.bytes ?? null, error: cold.error ?? null },
    warm: {
      count: SAMPLES,
      errors: errors.length,
      bytes,
      ttfb,
      total,
      samples: okSamples.map((r) => Math.round(r.ttfb)),
    },
    region,
    cache,
    outliers,
    pass,
  });
}

// Concurrent burst — mimics the page firing several small requests at once.
let burst = null;
if (!networkDown) {
  const burstPaths = ['/api/stats', '/api/auth/me', '/api/listings', '/api/stats', '/api/auth/me', '/api/stats'];
  const started = performance.now();
  const settled = await Promise.all(
    Array.from({ length: BURST_COUNT }, (_, i) => probe(burstPaths[i % burstPaths.length]))
  );
  const wall = performance.now() - started;
  const failuresInBurst = settled.filter((r) => !r.ok || ![200, 401].includes(r.status));
  const perReq = settled.filter((r) => r.ok).map((r) => r.ttfb).sort((a, b) => a - b);
  const burstPass = failuresInBurst.length === 0 && wall <= BURST_BUDGET_MS;
  burst = {
    count: BURST_COUNT,
    wallMs: wall,
    slowestReqMs: perReq.length ? perReq[perReq.length - 1] : null,
    medianReqMs: percentile(perReq, 50),
    failures: failuresInBurst.length,
    budgetMs: BURST_BUDGET_MS,
    pass: burstPass,
  };
  if (!burstPass) {
    failures.push(
      `burst (${
        failuresInBurst.length ? `${failuresInBurst.length} failed request(s)` : `${fmtMs(wall)} wall`
      }): budget ${BURST_BUDGET_MS}ms, got ${fmtMs(wall)} wall`
    );
  }
}

if (networkDown) {
  const payload = {
    target: BASE,
    ok: false,
    unreachable: true,
    error: networkDown,
    failures: [`target unreachable: ${BASE} (${networkDown})`],
  };
  if (JSON_OUT) console.log(JSON.stringify(payload, null, 2));
  else console.log(`WARN  latency target unreachable: ${BASE} (${networkDown}). Start the server (npm run dev) or set LATENCY_BASE_URL.`);
  process.exitCode = STRICT ? 1 : 0;
}

const ok = failures.length === 0;

// Note: we set process.exitCode and let Node exit naturally — calling
// process.exit() while fetch keep-alive handles close crashes on Windows.
if (!networkDown && JSON_OUT) {
  console.log(JSON.stringify({ target: BASE, samples: SAMPLES, ok, failures, endpoints: results, burst }, null, 2));
  process.exitCode = ok ? 0 : 1;
} else if (!networkDown) {
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);

console.log(`\nLatency probe — ${BASE}`);
console.log(
  `Warm samples per endpoint: ${SAMPLES} · budgets (warm p95 TTFB): API ≤ ${BUDGET.api}ms · page ≤ ${BUDGET.page}ms` +
    (EXPECT_REGION ? ` · expected API region: ${EXPECT_REGION}` : '') +
    '\n'
);
console.log(
  `${pad('ENDPOINT', 42)}${lpad('STATUS', 7)}${lpad('REGION', 8)}${lpad('SIZE', 9)}${lpad('COLD', 9)}${lpad('P50', 9)}${lpad('P95', 9)}${lpad('MAX', 9)}${lpad('BUDGET', 9)}  RESULT`
);
for (const r of results) {
  const status = r.cold.ok && r.cold.status !== undefined ? String(r.cold.status) : 'ERR';
  // Cold column gets a marker when it looks like a cold start / wrong region.
  const coldCell = r.cold.ttfb != null && r.cold.ttfb > COLD_FLAG_MS ? `${Math.round(r.cold.ttfb)}ms!` : fmtMs(r.cold.ttfb);
  console.log(
    pad(r.label.slice(0, 41), 42) +
      lpad(status, 7) +
      lpad(r.tier === 'api' ? (r.region || '—') : '—', 8) +
      lpad(fmtBytes(r.warm.bytes), 9) +
      lpad(coldCell, 9) +
      lpad(fmtMs(r.warm.ttfb.p50), 9) +
      lpad(fmtMs(r.warm.ttfb.p95), 9) +
      lpad(fmtMs(r.warm.ttfb.max), 9) +
      lpad(`<=${r.budgetP95}ms`, 9) +
      `  ${r.pass ? 'PASS' : 'FAIL'}`
  );
  const p50 = r.warm.ttfb.p50;
  const p95 = r.warm.ttfb.p95;
  for (const o of r.outliers || []) {
    console.log(
      o.kept
        ? `      ! persistent spike: ${fmtMs(o.spikeMs)} kept after retry (${o.retryMs == null ? 'retry failed' : fmtMs(o.retryMs)})`
        : `      ! transient spike: ${fmtMs(o.spikeMs)} → retry ${fmtMs(o.retryMs)} (ignored as network blip)`
    );
  }
  if (p50 && p95 && p95 > p50 * 2.5) {
    console.log(`      ! high jitter: p95 is ${(p95 / p50).toFixed(1)}× p50 (cold parent? region miss? cache busting?)`);
  }
  if (r.region && EXPECT_REGION && r.tier === 'api' && r.region !== EXPECT_REGION) {
    console.log(`      ! served from region '${r.region}' — expected '${EXPECT_REGION}' (check preferredRegion)`);
  }
  if (r.cold.ttfb != null && r.cold.ttfb > COLD_FLAG_MS) {
    console.log(
      `      ! cold request took ${fmtMs(r.cold.ttfb)} (first hit after deploy/scale-to-zero — or the route is running far from the DB; check preferredRegion)`
    );
  }
  if (r.warm.bytes != null && r.warm.bytes < 1024 && r.warm.ttfb.p95 != null && r.warm.ttfb.p95 > 500) {
    console.log(`      ! tiny payload (${fmtBytes(r.warm.bytes)}) but slow p95 — check cold cache, DB round-trips, region`);
  }
}

if (burst) {
  console.log(
    `\nBurst (${burst.count} concurrent small requests): wall ${fmtMs(burst.wallMs)} · slowest ${fmtMs(burst.slowestReqMs)} · median ${fmtMs(
      burst.medianReqMs
    )} · failures ${burst.failures} · budget ≤ ${burst.budgetMs}ms  ${burst.pass ? 'PASS' : 'FAIL'}`
  );
}

console.log(
  ok
    ? `\nLatency: all checks passed (${results.length} endpoints, ${SAMPLES} warm samples each).`
    : `\nLatency: ${failures.length} failure(s):\n${failures.map((f) => `  - ${f}`).join('\n')}`
);
  process.exitCode = ok ? 0 : 1;
}
