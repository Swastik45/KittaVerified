# Bug Audit — KittaVerified

Audit date: 2026-12-24. Scope: frontend + backend. Severity: **C**ritical / **H**igh / **M**edium / **L**ow.
Status: `FIXED` (in code), `PARTIAL`, `OPEN`.

## Frontend

| ID | Sev | Issue | Status / Fix |
|---|---|---|---|
| F1 | **H** | Landing 3D scene renders continuously at full DPR with AA + shadows on mobile GPUs → lag, heat, battery drain | `FIXED` — coarse-pointer caps (DPR 1.25, no AA, shadows off on mobile), RAF pauses when tab hidden, dust-mote updates skipped on mobile |
| F2 | **H** | `100vh` sections jump on mobile as the URL bar shows/hides → scroll jank on landing | `FIXED` — landing sections use `100dvh` |
| F3 | M | Scroll handler calls `setActiveStep` on every scroll event (landing progress rail) | `OPEN` — React bails on identical state, but throttle (rAF flag) still recommended |
| F4 | M | Sequential fetch waterfalls (`/me` → listings) doubled wall-clock latency | `FIXED` — dashboard/farmer/inbox/map fetch in parallel; redundant `farmerId` param removed |
| F5 | M | Dev-only duplicate requests (React StrictMode double effects) make Network tab look 2× slower | `OPEN` (dev only) — inflight-promise dedupe if desired; production unaffected |
| F6 | M | `sessionStorage` caches (user, plots) have no TTL/version — stale data can flash before refresh | `OPEN` — add versioned keys or short TTL |
| F7 | M | `PlotBoundaryDrawer` loads Leaflet + draw plugin from CDN at runtime → latency + single point of failure | `OPEN` — bundle from npm (`leaflet` is already a dependency) |
| F8 | L | Thread photo `<img>` without `loading="lazy"`/alt optimisation | `OPEN` |
| F9 | L | Inbox thread view has no polling — new messages invisible until reload | `OPEN` — add interval refetch (10–15 s) or focus refresh |
| F10 | L | Landing canvas keeps animating at page bottom (last section) — minor battery cost | `PARTIAL` — tab-hidden pause exists; off-screen pause N/A for fixed canvas |
| F11 | **H** | Mobile hero content taller than the viewport (`items-center` + oversized type) overflowed under the header and grew the first section taller than one screen → "first screen needs extra scroll before it moves on", text swallowed the scene | `FIXED` — viewport-scaled clamp typography, bottom-anchored compact hero, tighter rhythm; all four sections sized to fit one screen |
| F12 | **H** | `100dvh` sections reflow when the mobile URL bar collapses mid-scroll (first scroll expands the hero → phantom scroll + layout jank) | `FIXED` — all landing sections use stable `100svh` |
| F13 | M | Scroll fade logic had hard `opacity = 1` clamps for first/last sections → visible opacity pop at threshold crossing | `FIXED` — removed clamps; bell curve is naturally 1 when centered |
| F14 | **H** | Horses used hard-coded asymmetric offsets (`right.x*11`, `right.z*8.5`) against a road at offset 11 → drifted off the road; scale ~2× too large for the scene | `FIXED` — both axes use `ROAD_OFFSET`, scale cut ~45%, hooves lifted to road surface |
| F15 | **H** | Camera FOV fixed at 55° on portrait (aspect 0.46) → horizontal FOV ~27°, near objects loomed huge; FOV breathing also recomputed the projection matrix every frame | `FIXED` — portrait FOV widened to 70°, recomputed only on resize, breathing removed |
| F16 | M | Scroll mapping used stale `body.scrollHeight` sampled once at mount, while page used `documentElement`; damping was frame-rate dependent (slow on 30 fps mobile) | `FIXED` — anchors at each `data-world-section` center, ResizeObserver refresh, `THREE.MathUtils.damp` (λ 5.5) |
| F17 | M | Closing step rendered as a dark glass card panel, contradicting the "no cards / text floats over the scene" landing rule | `FIXED` — text-only closing block with text-shadows, matching steps 1–3 |
| F18 | M | Mobile GPU cost left on the table: max anisotropy on ground texture, desktop terrain tessellation/400 trees/340 dust motes, per-frame Vector3 allocations | `FIXED` — anisotropy 2 on touch, 84×104 terrain + 300 trees on touch, motes skipped entirely on touch, reusable vectors, rAF-throttled resize, `forceContextLoss` on unmount |

## Backend

| ID | Sev | Issue | Status / Fix |
|---|---|---|---|
| B1 | **H** | No rate limiting on auth (login/signup/OTP) or upload endpoints → brute-force / abuse surface | `PARTIAL` — OTP now DB-limited (5 attempts then invalidate, 60 s resend cooldown, CSPRNG codes; migration `20261231_otp_limits`). Still OPEN: login attempt limiting + upload throttling (needs IP-based limiter, e.g. Upstash) |
| B2 | M | `getUserFromRequest` fetches the full `User` row (incl. password hash, OTP fields) on every request | `FIXED` — selects only `id/name/email/companyName/role/createdAt/isActive` (`SessionUser`), and lazy-loads Prisma only after a session token verifies — logged-out `/api/auth/me` 401s skip Prisma cold start entirely |
| B3 | M | Nominatim calls (district check, geo search/reverse) uncached → rate-limit (1 req/s policy) risk under load | `OPEN` — cache by rounded coordinates (L1/L2 Redis already wired) |
| B4 | M | Function region vs DB region round-trips (DB in Seoul `ap-northeast-2`) | `FIXED` — `preferredRegion = 'icn1'` on hot routes + `connection_limit=10` |
| B5 | M | `/api/stats` prerendered at build → DB hit during CI/build without a database | `FIXED` — `force-dynamic` |
| B6 | M | No security headers (CSP, HSTS, X-Content-Type-Options) | `OPEN` — add `next.config` headers or middleware |
| B7 | L | Upload routes call `createBucket` + `getBucket` on every request | `OPEN` — memoise bucket check per instance |
| B8 | L | Some routes return raw `error.message` to clients (geo routes) | `OPEN` — sanitise to generic messages, log detail server-side |
| B9 | L | No request timeouts on Supabase Storage operations (hangs possible) | `OPEN` |
| B10 | **H** | Most API routes (stats, all auth flows, admin, uploads, geo) were not region-pinned → executed in Vercel's default US region while the DB is in Seoul; `/api/stats` also sent no HTTP cache headers, so the landing page's tiny fetch hit a cold far-away function on every visit (~1.3 s for 0.3 KB) | `FIXED` — every API route pins `preferredRegion = 'icn1'` (enforced by static check); `/api/stats` sends `Cache-Control: public, s-maxage=30, stale-while-revalidate=300` (errors `no-store`); geo GET routes are `force-dynamic` |
| B11 | M | No latency regression harness — slow small fetches (cold start, region miss, missing cache) were only visible in the browser Network tab | `FIXED` — `tests/latency.mjs` (`npm run test:latency`): cold vs warm TTFB, p50/p95/max, payload size, p95 budgets, 6-request burst wall time, `--json` output, jitter / tiny-payload / cold-start / region-mismatch flags, single-spike retry; nightly + manual workflow `.github/workflows/latency.yml`; probe scripts use `process.exitCode` to avoid the Node-on-Windows libuv exit crash |
| B12 | L | `/api/auth/me` and other dynamic GET JSON routes responded with `Cache-Control: public, max-age=0, must-revalidate` (Next.js default) — session-shaped responses should never be `public` | `FIXED` — shared `noStoreJson` helper (`src/lib/http.ts`) sends `Cache-Control: private, no-store`; used by all six session-dependent routes (`/api/auth/me`, `/api/listings`, land-verification GET/PUT, document GET, `/api/threads`, `/api/threads/[id]`) on every return path including 401/403/404/500 (enforced by static check: no bare `NextResponse.json` in session GET routes) |
| B13 | **H** | District binding rejected valid plots when Nominatim returned the county in Devanagari (`पर्सा जिल्ला`) while the owner typed English (`Parsa`) — the ASCII-only normaliser emptied Devanagari so it never matched | `FIXED` — all Nominatim calls send `accept-language: en`; shared `src/lib/district.ts` canonicalises all 77 districts across Devanagari ↔ Latin, strips `जिल्ला`/`District` suffixes and common spelling aliases (`Dhanusa`→`Dhanusha`, `Makawanpur`→`Makwanpur`, …); unknown Devanagari skips the hard check instead of rejecting; unit cases in `tests/district.mjs` + static checks |

## Resolved during pivot (for record)

- Land-verification data exposure (file keys/citizenship numbers in listing payloads) — owner/admin only, signed URLs ✔
- Credit-counter drift (stored wallet vs ledger) — counters removed, ledger-derived reads, append-only triggers ✔
- Cascade-delete provenance loss — FKs switched to `Restrict` ✔
- Legacy `FARMER`/`BUSINESS`/`Plantation` naming — renamed to `OWNER`/`BUYER`/`ParcelListing` ✔
- Terrain/asset height offset mismatch on landing 3D — world-space sampling fixed ✔
