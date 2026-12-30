# Tests & CI

```
tests/
  BUGS.md            # living bug audit (frontend + backend, severity-ranked)
  static-checks.mjs  # fast source assertions — runs in CI, no DB needed
  district.mjs       # unit cases for Nepal district name matching (Devanagari ↔ English)
  smoke.mjs          # runtime checks against a running server (status/content)
  latency.mjs        # runtime latency probe — cold vs warm, TTFB p50/p95, budgets, burst
.github/workflows/ci.yml       # install → prisma → typecheck → static checks → build
.github/workflows/latency.yml  # nightly / manual latency probe against a deployed URL
```

## Run locally

```bash
npm test               # static checks + district matching unit cases (no DB/server needed)
npm run test:smoke     # runtime smoke — needs `npm run dev` running (or SMOKE_BASE_URL)
npm run test:latency   # latency probe — needs `npm run dev` running (or LATENCY_BASE_URL)
npx tsc --noEmit       # typecheck (also part of CI)
```

### Latency probe (`tests/latency.mjs`)

Measures, per hot endpoint: **cold** request (first hit, reported not budgeted), then N warm samples with **TTFB**, total time, payload bytes, status — reports p50 / p95 / max and enforces a **p95 budget**. Also runs a **concurrent burst** of 6 tiny requests (what a page load does) with a wall-time budget.

Public checks: landing page, `/converter`, `/legal`, `/login`, `/signup`, `/api/stats`, `/api/geo/search`, `/api/auth/me` (expects 401), `/api/listings` (expects 401), `/api/threads` (expects 401).

Authenticated field-panel checks: the probe logs in **once per account** (login is rate-limited, so it is reported but never sampled) and then measures that panel's real pages and APIs with its session cookie:

| Panel | Account | Routes covered |
|---|---|---|
| Admin | `psamarpaudel@gmail.com` | `/dashboard`, `/map`, `/api/auth/me`, `/api/listings`, a discovered listing's `/api/listings/:id/land-verification`, signed-URL `documents/naksa` + `?stream=1` preview |
| Farmer (owner) | `pswastik681@gmail.com` | `/dashboard`, `/map`, `/inbox`, `/list-parcel`, `/inbox/:id`, `/api/auth/me`, `/api/listings`, `/api/threads`, `/api/threads/:id`, `/api/listings/:id/land-verification` |
| Business (buyer) | `shaligrampaudel35@gmail.com` | `/dashboard`, `/map`, `/inbox`, `/inbox/:id`, `/api/auth/me`, `/api/listings`, `/api/threads`, `/api/threads/:id` |

Listing and thread IDs are discovered live from each account's `/api/listings` and `/api/threads` responses, so deep routes are tested even as data changes. Each panel also runs **page-load bursts** (the parallel requests a browser fires: dashboard `auth/me + listings`, inbox `auth/me + threads`, thread page `auth/me + thread`, admin inspect `land-verification + documents/naksa`) with the same wall-time budget. Override accounts with `LATENCY_ACCOUNTS` (JSON array) or skip them with `LATENCY_SKIP_AUTH=1`.

Output ends with a **Bottleneck ranking** (slowest warm p95 across all checks) and **Coldest first hits**, so the route slowing a panel down is obvious. Flags tiny payloads (<1 KB) with slow p95, high jitter (p95 > 2.5× p50), cold requests > 1 s (classic sign of cold start or wrong region), and API routes served from a region other than `icn1` (read from Vercel's `x-vercel-id`).

**Single-blip protection:** with small sample counts p95 equals the max, so one carrier hiccup would fail a healthy route. Any warm sample above `max(1000ms, 3× median)` is re-probed once: if the retry is normal it is reported as a transient spike (`1551ms → 340ms`) and replaced; if the retry is still slow the failure stands. Both outcomes are printed and included in `--json` (`outliers`).

| Env var | Default | Meaning |
|---|---|---|
| `LATENCY_BASE_URL` | `http://localhost:3000` | target base URL |
| `LATENCY_SAMPLES` | `7` | warm samples per endpoint |
| `LATENCY_BUDGET_API_MS` | `700` | p95 TTFB budget for JSON APIs (public + panel) |
| `LATENCY_BUDGET_PAGE_MS` | `1500` | p95 TTFB budget for HTML pages |
| `LATENCY_BUDGET_ASSET_MS` | `3000` | p95 TTFB budget for streamed document previews |
| `LATENCY_BUDGET_BURST_MS` | `2000` | wall-time budget for public + panel-page bursts |
| `LATENCY_BURST` | `6` | concurrent requests in the public burst |
| `LATENCY_BYPASS_CACHE` | `0` | `1` adds `Cache-Control: no-cache` to force origin (skip CDN) |
| `LATENCY_STRICT` | `0` | `1` exits non-zero when target is unreachable (CI) |
| `LATENCY_EXPECT_REGION` | `icn1` | required Vercel function region for API routes (`''` disables) |
| `LATENCY_SPIKE_MS` | `1000` | minimum sample time eligible for spike retry |
| `LATENCY_COLD_FLAG_MS` | `1000` | cold request above this is flagged |
| `LATENCY_SKIP_AUTH` | `0` | `1` skips panel logins + authenticated route checks |
| `LATENCY_ACCOUNTS` | built-in 3 panel accounts | JSON array `[{panel,email,password}]` overriding the accounts |

Login calls are not sampled: `POST /api/auth/login` allows 10 attempts per 15 minutes per IP, so one run uses 3 logins (one per panel account). Running the probe repeatedly in a few minutes can hit `429` — restart the dev server / wait, or use `LATENCY_SKIP_AUTH=1` for public-only runs.

`node tests/latency.mjs --json > latency.json` emits machine-readable output for CI artifacts.

Quick diagnosis cheat-sheet:
- **Tiny payload (<1 KB) + p95 > 500 ms** → querying a distant DB/region, uncached function, or cold start.
- **Cold ≫ warm** → normal scale-to-zero; if it stays high, check `preferredRegion` (all routes must be `icn1`, enforced by `static-checks.mjs`).
- **High jitter (p95 ≫ p50)** → missing cache header, per-request external call (Nominatim), or connection churn.

## CI pipelines

**`.github/workflows/ci.yml`** — every push/PR to `main` (and `next`):
1. `npm ci`
2. `npx prisma generate` + `npx prisma validate`
3. `npx tsc --noEmit`
4. `npm test` (static checks + district matching unit tests)
5. `npm run build` (dummy env — no DB required at build time; `/api/stats` is `force-dynamic`)

**`.github/workflows/latency.yml`** — nightly at 02:00 UTC and manual `workflow_dispatch`:
- runs `tests/latency.mjs` (strict, 7 samples) against `vars.LATENCY_BASE_URL` (or the `base_url` input)
- uploads `latency.json` as a build artifact (14 days)
- skips cleanly if no URL is configured → set repository variable `LATENCY_BASE_URL` to your production URL to activate

## Adding checks

- **Invariant/regression checks** → add to `static-checks.mjs` (keep them fast and deterministic).
- **Pure domain logic** → add unit cases to `district.mjs` (transpiles the TS module with the installed `typescript` package so it runs on Node 20 in CI).
- **Endpoint behaviour** → add to `smoke.mjs` (public endpoints only; authenticated flows need a seeded test user — future work).
- **Endpoint speed** → add public endpoints to `ENDPOINTS`, or panel routes to `buildPanelDefs()` in `latency.mjs` with an `accept` status list and `tier` (`api`, `page`, or `asset`).
- **Found a bug?** Log it in `BUGS.md` with severity + repro before fixing; flip status to `FIXED` with the commit reference.
