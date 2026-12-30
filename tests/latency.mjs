#!/usr/bin/env node
/**
 * Latency probe — catches "0.3 KB request taking 1.3 s" regressions and shows
 * which route is slowing a panel down.
 *
 * For each endpoint it measures:
 *   - cold request (first hit after deploy / scale-to-zero — reported, never budgeted)
 *   - N warm requests: TTFB (headers), total (body read), payload bytes, status
 *   - p50 / p95 / max and budget check (p95)
 * It also fires concurrent bursts (what a page load does) and budgets the wall
 * time for each burst.
 *
 * Public checks run first. Then, unless LATENCY_SKIP_AUTH=1, it logs in once per
 * configured panel account (admin / farmer / business) and probes every page and
 * API that panel calls, including dynamically discovered listing + thread routes.
 *
 * Usage:
 *   npm run test:latency
 *   LATENCY_BASE_URL=https://your-app.vercel.app npm run test:latency
 *   LATENCY_SAMPLES=9 npm run test:latency
 *   LATENCY_SKIP_AUTH=1 npm run test:latency          # public endpoints only
 *   LATENCY_ACCOUNTS='[{"panel":"admin","email":"...","password":"..."}]' npm run test:latency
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
 *   LATENCY_BUDGET_ASSET_MS   p95 budget for streamed document previews (default 3000)
 *   LATENCY_BUDGET_BURST_MS   wall-time budget for concurrent bursts (default 2000)
 *   LATENCY_BURST             number of concurrent requests in the public burst (default 6)
 *   LATENCY_COLD_FLAG_MS      cold request above this is called out (default 1000)
 *   LATENCY_TIMEOUT_MS        per-request timeout (default 15000)
 *   LATENCY_SKIP_AUTH         1 = skip panel logins + authenticated route checks
 *   LATENCY_ACCOUNTS          JSON array overriding the built-in panel accounts
 *
 * Login calls are NOT sampled: POST /api/auth/login is rate-limited (10 per
 * 15 min per IP), so the probe logs in once per account per run.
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
const SKIP_AUTH = process.env.LATENCY_SKIP_AUTH === '1';
const BUDGET = {
  api: Number(process.env.LATENCY_BUDGET_API_MS || 700),
  page: Number(process.env.LATENCY_BUDGET_PAGE_MS || 1500),
  asset: Number(process.env.LATENCY_BUDGET_ASSET_MS || 3000),
};

// Panel test accounts. Override with LATENCY_ACCOUNTS (JSON array) so CI/secrets
// can supply credentials without editing this file.
const DEFAULT_ACCOUNTS = [
  { panel: 'admin', label: 'Admin panel', email: 'psamarpaudel@gmail.com', password: 'Kitsaws@123' },
  { panel: 'farmer', label: 'Farmer (landowner) panel', email: 'pswastik681@gmail.com', password: 'Swastik@123' },
  { panel: 'business', label: 'Business (buyer) panel', email: 'shaligrampaudel35@gmail.com', password: 'Swastik@123' },
];

function loadAccounts() {
  if (SKIP_AUTH) return [];
  const raw = process.env.LATENCY_ACCOUNTS;
  if (!raw || !raw.trim()) return DEFAULT_ACCOUNTS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('expected a JSON array');
    return parsed
      .filter((a) => a && typeof a.email === 'string' && typeof a.password === 'string')
      .map((a, i) => ({
        panel: String(a.panel || `account${i + 1}`),
        label: String(a.label || a.panel || `Account ${i + 1}`),
        email: a.email,
        password: a.password,
      }));
  } catch (err) {
    console.error(`Invalid LATENCY_ACCOUNTS JSON: ${err?.message || err}`);
    process.exit(1);
  }
}

const ENDPOINTS = [
  { id: 'landing', label: 'landing page (/)', path: '/', accept: [200], tier: 'page' },
  { id: 'converter-page', label: 'unit converter (/converter)', path: '/converter', accept: [200], tier: 'page' },
  { id: 'legal-page', label: 'legal page (/legal)', path: '/legal', accept: [200], tier: 'page' },
  { id: 'login-page', label: 'login page (/login)', path: '/login', accept: [200], tier: 'page' },
  { id: 'signup-page', label: 'signup page (/signup)', path: '/signup', accept: [200], tier: 'page' },
  { id: 'stats', label: '/api/stats — tiny JSON (landing fetch)', path: '/api/stats', accept: [200], tier: 'api' },
  { id: 'geo-search', label: '/api/geo/search?q=kathmandu — cached geo', path: '/api/geo/search?q=kathmandu', accept: [200], tier: 'api' },
  { id: 'me', label: '/api/auth/me — tiny 401 JSON', path: '/api/auth/me', accept: [401], tier: 'api' },
  { id: 'listings', label: '/api/listings — 401 JSON', path: '/api/listings', accept: [401], tier: 'api' },
  { id: 'threads-unauth', label: '/api/threads — 401 JSON', path: '/api/threads', accept: [401], tier: 'api' },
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

/** Function region from Vercel's x-vercel-id header ('' when not on Vercel).
 *  API responses use "<edge>::<region>::<id>"; static responses omit the
 *  region segment ("<edge>::<id>"), so require all three parts. */
function regionOf(sample) {
  const parts = (sample?.vercelId || '').split('::');
  return parts.length >= 3 ? parts[1] : '';
}

const epCacheKey = (cookie, path) => `${cookie}::${path}`;
// First-hit samples captured while discovering listing/thread IDs, reused as
// each endpoint's "cold" probe so discovery doesn't hide cold-start latency.
const discovery = new Map();

async function probe(path, opts = {}) {
  const started = performance.now();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: opts.method || 'GET',
      headers: {
        'user-agent': 'KittaVerified-latency-probe/2.0',
        ...(opts.cookie ? { cookie: opts.cookie } : {}),
        ...(opts.body ? { 'content-type': 'application/json' } : {}),
        ...(BYPASS_CACHE ? { 'cache-control': 'no-cache', pragma: 'no-cache' } : {}),
        ...(opts.headers || {}),
      },
      body: opts.body,
      signal: AbortSignal.timeout(opts.timeoutMs || TIMEOUT_MS),
      redirect: 'manual',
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
    xCache: res.headers.get('x-cache') || '',
    serverTiming: res.headers.get('server-timing') || '',
    ...(opts.returnBody ? { text: body } : {}),
  };
}

async function discover(path, cookie) {
  const sample = await probe(path, { cookie, returnBody: true });
  let json = null;
  if (sample.ok) {
    try {
      json = JSON.parse(sample.text || '');
    } catch {
      json = null;
    }
  }
  const cold = { ...sample };
  delete cold.text;
  discovery.set(epCacheKey(cookie, path), cold);
  return { json };
}

async function login(account) {
  const started = performance.now();
  let res;
  try {
    res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: {
        'user-agent': 'KittaVerified-latency-probe/2.0',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ email: account.email, password: account.password }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'manual',
    });
  } catch (err) {
    return { ok: false, error: err?.cause?.message || err?.message || 'network error' };
  }
  const ttfb = performance.now() - started;
  let text = '';
  try {
    text = await res.text();
  } catch {
    // response body unreadable; status still tells us what happened
  }
  const total = performance.now() - started;
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')]
        : [];
  const match = setCookies.join('; ').match(/(?:^|[;,]\s*)carbon_session=([^;,\s]+)/);
  const cookie = match ? `carbon_session=${match[1]}` : '';
  const ok = res.status === 200 && Boolean(cookie);
  return {
    ok,
    status: res.status,
    ttfb,
    total,
    bytes: Buffer.byteLength(text),
    cookie,
    user: json?.user || null,
    error: ok
      ? null
      : res.status === 200
        ? 'no carbon_session cookie in login response'
        : json?.error || `status ${res.status}`,
  };
}

const failures = [];
const results = [];
const panelResults = [];
const panelSummaries = [];
const panelBursts = [];
let networkDown = null;
let burst = null;

async function measureEndpoint(ep, opts = {}) {
  // Streamed document previews can be several MB; give them a longer timeout so
  // a slow (but working) asset download isn't reported as a failed request.
  const timeoutMs = ep.tier === 'asset' ? Math.max(TIMEOUT_MS, 30000) : TIMEOUT_MS;
  const cookieOpts = { ...(ep.cookie ? { cookie: ep.cookie } : {}), timeoutMs };
  const cacheKey = ep.cookie ? epCacheKey(ep.cookie, ep.path) : null;
  let cold = cacheKey && discovery.has(cacheKey) ? discovery.get(cacheKey) : null;
  if (cacheKey && cold) discovery.delete(cacheKey);
  if (!cold) cold = await probe(ep.path, cookieOpts);

  // First public endpoint unreachable → target is not running. Stop and report.
  if (opts.firstPublic && !cold.ok && cold.status === undefined) {
    return { unreachable: true, error: cold.error };
  }

  const warm = [];
  for (let i = 0; i < SAMPLES; i++) {
    warm.push(await probe(ep.path, cookieOpts));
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
      const retry = await probe(ep.path, cookieOpts);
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
  const budget = BUDGET[ep.tier] ?? BUDGET.api;
  const region = okSamples.map(regionOf).find(Boolean) || '';
  const last = okSamples[okSamples.length - 1];
  const cache = last?.vercelCache || last?.xCache || '';
  const regionMismatch =
    ep.tier !== 'page' && region !== '' && EXPECT_REGION !== '' && region !== EXPECT_REGION;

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

  return {
    id: ep.id,
    label: ep.label,
    panel: ep.panel || 'public',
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
  };
}

function panelForRole(role) {
  const r = String(role || '').toUpperCase();
  if (r === 'ADMIN') return { key: 'admin', title: 'Admin panel' };
  if (r === 'BUYER' || r === 'COMPANY') return { key: 'business', title: 'Business (buyer) panel' };
  return { key: 'farmer', title: 'Farmer (landowner) panel' };
}

function pickListingId(listings, role) {
  if (!Array.isArray(listings) || listings.length === 0) return null;
  if (role === 'ADMIN') {
    const pending = listings.find((l) => l.status === 'PENDING');
    if (pending) return pending.id;
  }
  const withVerification = listings.find((l) => l.landVerification);
  return (withVerification || listings[0]).id;
}

function buildPanelDefs({ panelKey, cookie, listingId, threadId }) {
  const tag = `[${panelKey}] `;
  const endpoints = [];
  const add = (slug, label, path, tier = 'api', accept = [200]) => {
    endpoints.push({
      id: `${panelKey}:${slug}`,
      panel: panelKey,
      label: `${tag}${label}`,
      path,
      accept,
      tier,
      cookie,
    });
  };

  add('auth-me', 'GET /api/auth/me (session)', '/api/auth/me');
  add('listings', 'GET /api/listings (panel data)', '/api/listings');

  if (panelKey === 'admin') {
    add('dashboard', 'GET /dashboard (HTML)', '/dashboard', 'page');
    add('map', 'GET /map (HTML)', '/map', 'page');
    if (listingId) {
      add('land-verification', 'GET /api/listings/:id/land-verification', `/api/listings/${listingId}/land-verification`);
      add('naksa-meta', 'GET .../documents/naksa (signed URL)', `/api/listings/${listingId}/land-verification/documents/naksa`);
      add('naksa-stream', 'GET .../documents/naksa?stream=1 (image)', `/api/listings/${listingId}/land-verification/documents/naksa?stream=1`, 'asset');
    }
  } else if (panelKey === 'farmer') {
    add('threads', 'GET /api/threads (own inquiries)', '/api/threads');
    add('dashboard', 'GET /dashboard (HTML)', '/dashboard', 'page');
    add('map', 'GET /map (HTML)', '/map', 'page');
    add('inbox', 'GET /inbox (HTML)', '/inbox', 'page');
    add('list-parcel', 'GET /list-parcel (HTML)', '/list-parcel', 'page');
    if (threadId) {
      add('thread', 'GET /api/threads/:id (conversation)', `/api/threads/${threadId}`);
      add('thread-page', 'GET /inbox/:id (HTML)', `/inbox/${threadId}`, 'page');
    }
    if (listingId) {
      add('land-verification', 'GET /api/listings/:id/land-verification', `/api/listings/${listingId}/land-verification`);
    }
  } else {
    add('threads', 'GET /api/threads (own inquiries)', '/api/threads');
    add('dashboard', 'GET /dashboard (HTML)', '/dashboard', 'page');
    add('map', 'GET /map (HTML)', '/map', 'page');
    add('inbox', 'GET /inbox (HTML)', '/inbox', 'page');
    if (threadId) {
      add('thread', 'GET /api/threads/:id (conversation)', `/api/threads/${threadId}`);
      add('thread-page', 'GET /inbox/:id (HTML)', `/inbox/${threadId}`, 'page');
    }
  }

  const bursts = [];
  const addBurst = (slug, label, requests) =>
    bursts.push({ id: `${panelKey}:${slug}`, panel: panelKey, label: `${tag}${label}`, cookie, requests });

  addBurst('dashboard-load', 'dashboard page data (auth/me + listings in parallel)', [
    { label: 'GET /api/auth/me', path: '/api/auth/me' },
    { label: 'GET /api/listings', path: '/api/listings' },
  ]);
  if (panelKey === 'admin') {
    if (listingId) {
      addBurst('audit-load', 'inspect record (verification + naksa meta in parallel)', [
        { label: 'GET /api/listings/:id/land-verification', path: `/api/listings/${listingId}/land-verification` },
        { label: 'GET /api/listings/:id/.../documents/naksa', path: `/api/listings/${listingId}/land-verification/documents/naksa` },
      ]);
    }
  } else {
    addBurst('inbox-load', 'inbox page data (auth/me + threads in parallel)', [
      { label: 'GET /api/auth/me', path: '/api/auth/me' },
      { label: 'GET /api/threads', path: '/api/threads' },
    ]);
    if (threadId) {
      addBurst('thread-load', 'conversation page data (auth/me + thread in parallel)', [
        { label: 'GET /api/auth/me', path: '/api/auth/me' },
        { label: 'GET /api/threads/:id', path: `/api/threads/${threadId}` },
      ]);
    }
  }

  return { endpoints, bursts };
}

async function runPanelBurst(def) {
  const started = performance.now();
  const settled = await Promise.all(
    def.requests.map((r) =>
      probe(r.path, { cookie: def.cookie }).then((sample) => ({
        label: r.label,
        path: r.path,
        ok: sample.ok,
        status: sample.status,
        ttfb: sample.ttfb ?? null,
        error: sample.error ?? null,
      }))
    )
  );
  const wall = performance.now() - started;
  const failed = settled.filter((r) => !r.ok || r.status !== 200);
  const perReq = settled.filter((r) => r.ok).map((r) => r.ttfb).sort((a, b) => a - b);
  const slowest = settled.filter((r) => r.ok).sort((a, b) => b.ttfb - a.ttfb)[0] || null;
  const pass = failed.length === 0 && wall <= BURST_BUDGET_MS;
  if (!pass) {
    const failedDetail = failed.length
      ? ` [${failed.map((f) => `${f.label}: ${f.ok ? `status ${f.status}` : f.error}`).join('; ')}]`
      : '';
    failures.push(
      `${def.label}: burst ${
        failed.length ? `${failed.length} failed request(s)${failedDetail}` : `${fmtMs(wall)} wall`
      } (budget ${BURST_BUDGET_MS}ms)` + (slowest ? `, slowest ${slowest.label} ${fmtMs(slowest.ttfb)}` : '')
    );
  }
  return {
    id: def.id,
    panel: def.panel,
    label: def.label,
    wallMs: wall,
    slowestReqMs: slowest?.ttfb ?? null,
    slowestRequest: slowest?.label ?? null,
    medianReqMs: percentile(perReq, 50),
    requests: settled.map((r) => ({
      label: r.label,
      status: r.status ?? null,
      ttfb: r.ttfb != null ? Math.round(r.ttfb) : null,
      ok: r.ok && r.status === 200,
    })),
    failures: failed.length,
    budgetMs: BURST_BUDGET_MS,
    pass,
  };
}

// ── Public endpoints ────────────────────────────────────────────────────────
for (const ep of ENDPOINTS) {
  const result = await measureEndpoint(ep, { firstPublic: results.length === 0 });
  if (result.unreachable) {
    networkDown = result.error;
    break;
  }
  results.push(result);
}

// Concurrent public burst — mimics the landing page firing several small requests at once.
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
      `burst (${failuresInBurst.length ? `${failuresInBurst.length} failed request(s)` : `${fmtMs(wall)} wall`}): budget ${BURST_BUDGET_MS}ms, got ${fmtMs(wall)} wall`
    );
  }
}

// ── Authenticated panel endpoints ───────────────────────────────────────────
const accounts = loadAccounts();
if (!networkDown) {
  for (const account of accounts) {
    const loggedIn = await login(account);
    const summary = {
      configuredPanel: account.panel,
      panel: account.panel,
      panelLabel: account.label,
      account: account.email,
      role: loggedIn.user?.role || null,
      login: {
        ok: loggedIn.ok,
        status: loggedIn.status ?? null,
        ttfb: loggedIn.ttfb ?? null,
        total: loggedIn.total ?? null,
        error: loggedIn.error ?? null,
      },
      discovered: { listings: 0, threads: 0, listingId: null, threadId: null },
      endpoints: [],
      bursts: [],
    };

    if (!loggedIn.ok) {
      failures.push(
        `[${account.panel}] login failed for ${account.email}: ${loggedIn.error || `status ${loggedIn.status}`}`
      );
      panelSummaries.push(summary);
      continue;
    }

    const actual = panelForRole(loggedIn.user?.role);
    summary.panel = actual.key;
    summary.panelLabel = actual.title;
    if (actual.key !== account.panel) {
      summary.note = `configured as '${account.panel}' but login returned role ${loggedIn.user?.role}; ran '${actual.key}' panel checks`;
    }

    const cookie = loggedIn.cookie;
    const role = String(loggedIn.user?.role || '').toUpperCase();

    // Discover real listing/thread IDs so deep routes are measured, not just
    // the list endpoints. These first requests are reused as the cold probes.
    const listingsDisc = await discover('/api/listings', cookie);
    const listings = Array.isArray(listingsDisc.json?.listings) ? listingsDisc.json.listings : [];
    const listingId = pickListingId(listings, role);
    summary.discovered.listings = listings.length;
    summary.discovered.listingId = listingId || null;

    let threadId = null;
    if (actual.key !== 'admin') {
      const threadsDisc = await discover('/api/threads', cookie);
      const threads = Array.isArray(threadsDisc.json?.threads) ? threadsDisc.json.threads : [];
      threadId = threads[0]?.id || null;
      summary.discovered.threads = threads.length;
      summary.discovered.threadId = threadId || null;
    }

    const defs = buildPanelDefs({ panelKey: actual.key, cookie, listingId, threadId });
    for (const ep of defs.endpoints) {
      const result = await measureEndpoint(ep);
      if (result.unreachable) {
        failures.push(`${ep.label}: target unreachable (${result.error})`);
        continue;
      }
      summary.endpoints.push(result);
      panelResults.push(result);
    }

    for (const burstDef of defs.bursts) {
      const burstResult = await runPanelBurst(burstDef);
      summary.bursts.push(burstResult);
      panelBursts.push(burstResult);
    }

    panelSummaries.push(summary);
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

const allResults = [...results, ...panelResults];
const ok = failures.length === 0;

// Note: we set process.exitCode and let Node exit naturally — calling
// process.exit() while fetch keep-alive handles close crashes on Windows.
if (!networkDown && JSON_OUT) {
  console.log(
    JSON.stringify(
      {
        target: BASE,
        samples: SAMPLES,
        ok,
        failures,
        endpoints: allResults,
        burst,
        panels: panelSummaries,
        panelBursts,
      },
      null,
      2
    )
  );
  process.exitCode = ok ? 0 : 1;
} else if (!networkDown) {
  const pad = (s, n) => String(s).padEnd(n);
  const lpad = (s, n) => String(s).padStart(n);

  const printResultsTable = (list, heading) => {
    if (heading) console.log(`\n${heading}`);
    console.log(
      `${pad('ENDPOINT', 52)}${lpad('STATUS', 7)}${lpad('REGION', 8)}${lpad('SIZE', 9)}${lpad('COLD', 9)}${lpad('P50', 9)}${lpad('P95', 9)}${lpad('MAX', 9)}${lpad('BUDGET', 9)}  RESULT`
    );
    for (const r of list) {
      const status = r.cold.ok && r.cold.status !== undefined ? String(r.cold.status) : 'ERR';
      // Cold column gets a marker when it looks like a cold start / wrong region.
      const coldCell =
        r.cold.ttfb != null && r.cold.ttfb > COLD_FLAG_MS ? `${Math.round(r.cold.ttfb)}ms!` : fmtMs(r.cold.ttfb);
      console.log(
        pad(r.label.slice(0, 51), 52) +
          lpad(status, 7) +
          lpad(r.tier !== 'page' ? r.region || '—' : '—', 8) +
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
      if (r.region && EXPECT_REGION && r.tier !== 'page' && r.region !== EXPECT_REGION) {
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
  };

  console.log(`\nLatency probe — ${BASE}`);
  console.log(
    `Warm samples per endpoint: ${SAMPLES} · budgets (warm p95 TTFB): API ≤ ${BUDGET.api}ms (public + panel) · asset ≤ ${BUDGET.asset}ms · page ≤ ${BUDGET.page}ms` +
      (EXPECT_REGION ? ` · expected API region: ${EXPECT_REGION}` : '')
  );

  printResultsTable(results);

  if (burst) {
    console.log(
      `\nPublic burst (${burst.count} concurrent small requests): wall ${fmtMs(burst.wallMs)} · slowest ${fmtMs(burst.slowestReqMs)} · median ${fmtMs(
        burst.medianReqMs
      )} · failures ${burst.failures} · budget ≤ ${burst.budgetMs}ms  ${burst.pass ? 'PASS' : 'FAIL'}`
    );
  }

  if (accounts.length === 0) {
    console.log('\nAuthenticated panel checks: skipped (LATENCY_SKIP_AUTH=1 or no accounts configured).');
  } else {
    console.log('\nPanel logins (one POST /api/auth/login per account — not sampled, login route is rate-limited):');
    console.log(
      `${pad('PANEL', 10)}${pad('ACCOUNT', 34)}${pad('ROLE', 9)}${lpad('STATUS', 8)}${lpad('TIME', 9)}  RESULT`
    );
    for (const p of panelSummaries) {
      const status = p.login.status ?? 'ERR';
      console.log(
        pad(p.panel, 10) +
          pad(p.account.slice(0, 33), 34) +
          pad(p.role || '—', 9) +
          lpad(String(status), 8) +
          lpad(fmtMs(p.login.total ?? p.login.ttfb), 9) +
          `  ${p.login.ok ? 'OK' : 'FAIL'}${p.login.ok ? '' : ` — ${p.login.error || ''}`}`
      );
      if (p.note) console.log(`      ! ${p.note}`);
    }

    for (const p of panelSummaries) {
      console.log(`\n── ${p.panelLabel} · ${p.account} · role ${p.role || '—'} ${'─'.repeat(18)}`);
      if (!p.login.ok) {
        console.log(`      ! login failed — panel checks skipped (${p.login.error || `status ${p.login.status}`})`);
        continue;
      }
      if (p.endpoints.length) {
        printResultsTable(p.endpoints);
      } else {
        console.log('      (no panel endpoints discovered for this account)');
      }
      if (p.discovered.listings === 0 && p.panel !== 'business') {
        console.log('      note: account has 0 listings — listing detail routes skipped');
      }
      if (p.discovered.threads === 0 && p.panel !== 'admin') {
        console.log('      note: account has 0 threads — thread detail routes skipped');
      }
      if (p.bursts.length) {
        console.log('      Panel page-load bursts (parallel requests fired when the page opens):');
        for (const b of p.bursts) {
          console.log(
            `        ${b.label.slice(p.panel.length + 3)} — wall ${fmtMs(b.wallMs)} · slowest ${
              b.slowestRequest ? `${b.slowestRequest} ${fmtMs(b.slowestReqMs)}` : '—'
            } · budget ≤ ${b.budgetMs}ms  ${b.pass ? 'PASS' : 'FAIL'}`
          );
        }
      }
    }
  }

  if (allResults.length) {
    const slowestWarm = [...allResults]
      .filter((r) => r.warm.ttfb.p95 != null)
      .sort((a, b) => b.warm.ttfb.p95 - a.warm.ttfb.p95)
      .slice(0, 5);
    if (slowestWarm.length) {
      console.log('\nBottleneck ranking — slowest warm p95 TTFB across all checks:');
      slowestWarm.forEach((r, i) => {
        console.log(
          `  ${i + 1}. ${r.label} — p95 ${fmtMs(r.warm.ttfb.p95)} · p50 ${fmtMs(r.warm.ttfb.p50)} · budget ≤ ${r.budgetP95}ms${
            r.pass ? '' : '  ← OVER BUDGET'
          }`
        );
      });
    }
    const coldest = [...allResults]
      .filter((r) => r.cold.ttfb != null)
      .sort((a, b) => b.cold.ttfb - a.cold.ttfb)
      .slice(0, 5);
    if (coldest.length) {
      console.log('Coldest first hits (cold start / deploy / compile — reported, never budgeted):');
      coldest.forEach((r, i) => {
        console.log(`  ${i + 1}. ${r.label} — cold ${fmtMs(r.cold.ttfb)}`);
      });
    }
  }

  console.log(
    ok
      ? `\nLatency: all checks passed (${allResults.length} endpoints, ${SAMPLES} warm samples each).`
      : `\nLatency: ${failures.length} failure(s):\n${failures.map((f) => `  - ${f}`).join('\n')}`
  );
  process.exitCode = ok ? 0 : 1;
}
