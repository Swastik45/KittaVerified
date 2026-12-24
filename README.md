# KittaVerified — Verified Land Parcels, Nepal

A trust-first land marketplace for Nepal. Every parcel listing is **document-verified by a named admin before it can go live** — lalpurja (title deed), owner citizenship, naksha (napi) map, and land-tax clearance — then buyers and owners negotiate inside a parcel-bound message thread with photos, on a tamper-evident record.

> **Honest scope:** document verification is not a legal title guarantee. Legal transfer always happens at the Malpot office. Boundaries drawn on the map are labelled *owner-declared*, not survey-grade.

---

## Why this exists

Land deals in Nepal fail on trust: *is this kitta real, clear-titled, and truly the seller's?* KittaVerified answers that with a verification pipeline — checked identity, checked parcel documents, one-kitta-one-listing uniqueness, and an accountable verifier signature — instead of another listing board where sellers simply assert ownership in chat.

## How it works

**Owner → Admin → Buyer lifecycle:**

1. **Owner signs up** (email + password, activated by a 6-digit email OTP) and opens `/list-parcel`.
2. **Documents first** — the owner enters district, municipality, ward, kitta, sheet and citizenship details, and uploads four documents: **lalpurja, citizenship, naksha map, tax receipt**. Files go to a private bucket and the lalpurja is SHA-256 hashed.
3. **Boundary second** — the map flies to the declared district/municipality; the owner draws the parcel polygon. The server checks the polygon is inside Nepal, measures its area, and rejects plots whose centroid reverse-geocodes to a different district than the one declared (names are compared after canonicalising English/Devanagari spellings). The same district/municipality/ward/kitta can only be listed once platform-wide.
4. **Admin verification** — an `ADMIN` opens `/dashboard`, reviews the four documents through short-lived signed URLs, and signs the four-point checklist (Malpot record checked, no encumbrance, naksha verified, tax cleared). The admin's user id and timestamp are recorded.
5. **Publish** — only a fully `VERIFIED` land verification with all four checks and all four documents lets the admin approve the listing, which moves it to `LIVE`. Rejection requires a reason and withdraws the listing.
6. **Buyer inquiry** — buyers (`BUYER` / `COMPANY`) see only live listings with parcel identifiers redacted. A buyer can open one inquiry thread per listing and exchange text + photos; messages and photos stay attached to that parcel's record.

## Features

- **Lalpurja-first listing flow** — parcel identifiers and documents come first; the map then auto-locates the declared district/municipality and the owner draws the boundary inside that area.
- **District binding (server-enforced)** — submission reverse-geocodes the polygon centroid and rejects plots drawn outside the declared district. Nominatim is asked for English names, and `src/lib/district.ts` canonicalises all 77 districts across Devanagari ↔ Latin, strips `जिल्ला`/`District` suffixes and common spelling variants; an unmappable Devanagari name skips the hard check rather than falsely rejecting a valid plot.
- **Private document vault** — citizenship, lalpurja, naksa and tax documents live in a private Supabase bucket; reads are owner/admin-only via 60-second signed URLs. Sensitive identifiers (citizenship number, file keys) are never exposed in listing payloads.
- **Admin verification queue** — inspect private records, review all four documents, sign the four-point checklist. Publishing requires a completed verification.
- **Parcel uniqueness** — a district/municipality/ward/kitta can only be listed once, platform-wide.
- **Live marketplace** — verified parcels appear in buyer browse with asking price, land use and a verification badge; `/map` shows parcels geographically.
- **Parcel-bound inquiry threads** — buyers can only inquire on live listings; each thread is anchored to one parcel and two verified identities, with messages and photos.
- **3D landing experience** — a scroll-driven Three.js aerial flight over stylised Nepali terrain (Terai fields, terraced hills, snow ridge) with bundled animated models (horses, parrot, flamingo, stork) and glowing parcels igniting as you scroll. Four full-viewport sections (`100svh`), no cards or dark panels — text floats over the scene.

---

## Architecture

### System overview

```
Browser — Next.js 14 App Router · React 18 · Three.js · Leaflet
  /   /login   /signup   /dashboard   /list-parcel   /map   /inbox   /inbox/[id]
        │
        │ HTTPS
        ▼
Vercel Edge / CDN (nearest POP, e.g. bom1 for Nepal)
  • static pages served from the edge
  • /api/stats cached: public, s-maxage=30, stale-while-revalidate=300
  • session routes: private, no-store — never cached
        │
        │ function invocation
        ▼
Vercel Functions — pinned to icn1 (Seoul, next to the DB)
  Auth · Listings · Land verification · Threads · Admin · Uploads · Geo · Stats
  shared libs: session · auth · landVerification · geoArea · http · redis
        │
        ├──▶ Supabase Postgres (ap-northeast-2 / Seoul) via Prisma 5
        │        pooled DATABASE_URL (pgbouncer, connection_limit=10)
        │        DIRECT_URL for migrations
        ├──▶ Supabase Storage — private buckets, service-role access, signed URLs
        ├──▶ Cache — L1 in-process LRU + optional L2 Redis (falls back to L1)
        ├──▶ Nominatim — server-side forward/reverse geocoding
        └──▶ SMTP (Nodemailer) — account + password-reset OTP emails
```

### Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS |
| Database | PostgreSQL via Prisma 5 (Supabase, transaction pooler + direct migration URL) |
| Storage | Supabase Storage — private buckets, service-role uploads, short-lived signed reads |
| Auth | Email + password (bcrypt), email OTP (hashed, capped attempts), httpOnly JWT session cookie; role always resolved from the DB row |
| Maps | Leaflet (boundary drawing, GPS, place search); Nominatim proxied server-side |
| 3D landing | Three.js procedural terrain with bundled GLB models and textures |
| Cache | In-process LRU (`lru-cache`) with optional Redis L2 (`ioredis`) |
| Deployment | Vercel; every API function pins `preferredRegion = 'icn1'` |

### Request & response conventions

- **All 21 API routes** export `preferredRegion = 'icn1'` — the same region as the Supabase DB. Unpinned routes execute in Vercel's default region and turn tiny responses into 1 s+ cross-region round-trips. This is enforced by a static check.
- **Cookie-reading routes** are `dynamic = 'force-dynamic'` so Next never prerenders them against a database at build time.
- **Session-dependent routes** return through `noStoreJson()` (`src/lib/http.ts`), which sends `Cache-Control: private, no-store` on every return path — including 401/403/404/500. Six routes qualify: `/api/auth/me`, `/api/listings`, both land-verification routes, both thread GET routes.
- **Public stats** (`GET /api/stats`) is the only cached API: an L1/L2 cache for 30 s plus CDN `s-maxage=30, stale-while-revalidate=300`; errors are `no-store`. Listing creation and admin publish/reject clear the cache; other state changes land within the 30 s TTL.
- **Geo routes** (`/api/geo/search`, `/api/geo/reverse`) are public, uncached, `force-dynamic` proxies to Nominatim with request timeouts (caching them is tracked in `tests/BUGS.md` B3).

### Authentication & session model

- `POST /api/auth/signup` creates an inactive account with role `OWNER` (or `BUYER` when signup asks for buyer/company — never `ADMIN`). Passwords require 8+ chars with upper, lower and a digit and are bcrypt-hashed.
- OTPs are 6 digits generated with `crypto.randomInt`, stored bcrypt-hashed, valid 5 minutes, capped at 5 attempts (then invalidated), with a 60 s resend cooldown. If SMTP is not configured, the code is logged to the server console for development.
- Login issues an httpOnly, signed JWT cookie (`carbon_session`, 30 days, `JWT_SECRET`). Unverified accounts get a fresh OTP instead of a session.
- On each request `getUserFromRequest` verifies the JWT, then **lazy-loads Prisma only if a token exists** and selects only `id, name, email, companyName, role, createdAt, isActive`. The role is taken from the DB, never trusted from the token. Logged-out requests (e.g. the unauthenticated `/api/auth/me` probe) never touch the database.
- Password reset uses the same OTP machinery (separate hash/expiry columns).

### Document verification pipeline

| Stage | Where | What happens |
|---|---|---|
| Upload | `POST /api/uploads/land-title` | Owner-only, max 8 MB, file type detected from magic bytes (PDF/JPG/PNG/WEBP), stored at `${userId}/${type}/${uuid}.${ext}` in private bucket `land-verification-private` |
| Input validation | `src/lib/landVerification.ts` | Required district/municipality/ward/kitta/sheet/citizenship fields; every file key must belong to the caller's prefix and exist in storage; lalpurja is hashed (SHA-256) |
| Geospatial checks | `POST /api/listings` + `src/lib/geoArea.ts`, `src/lib/district.ts` | Boundary parsed/closed, polygon inside Nepal bounds, area measured in hectares, centroid reverse-geocoded to confirm the declared district (English/Devanagari canonical comparison) |
| Uniqueness | `ParcelListing.landParcelId` + `LandVerification` unique key | One district/municipality/ward/kitta can only be submitted once |
| Review | `PATCH /api/admin/listings/[id]/land-verification` | Admin-only; sets the four checklist booleans and status. `VERIFIED` requires all four checks and all four documents; `REJECTED` requires a reason; `verifiedByUserId`/`verifiedAt` record accountability |
| Publish | `POST /api/admin/verify` | Admin-only `APPROVE` requires a `VERIFIED` verification with all checks and documents, then sets listing `status = VERIFIED`, `listingStatus = LIVE`. `REJECT` withdraws the listing with a reason |
| Read | `GET /api/listings/[id]/land-verification` (+ `/documents/[type]`) | Owner or admin only; document URLs are signed for 60 seconds; responses are `private, no-store` |

### Storage model

Two **private** Supabase buckets (auto-created and verified non-public by the upload routes):

- `land-verification-private` — four document types per owner, accessed only through short-lived signed URLs.
- `listing-photos-private` — listing and inquiry-thread photos; a thread message can only reference a key matching `${userId}/${uuid}.(jpg|png|webp)`.

The service-role key stays server-side only (`SUPABASE_URL` is not `NEXT_PUBLIC`).

### Data model

Defined in `prisma/schema.prisma` (9 migrations in `prisma/migrations/`):

- **User** — identity, bcrypt password hash, role (`USER`, `OWNER`, `BUYER`, `COMPANY`, `AUDITOR`, `ADMIN`), activation flag, OTP/attempt/cooldown columns.
- **ParcelListing** — owner, title/description, location name, coordinates, area, land use, price, boundary GeoJSON, measured area, `landParcelId`; lifecycle via `VerificationStatus` (`PENDING → VERIFIED/REJECTED`) and `ListingStatus` (`DRAFT → PENDING_REVIEW → LIVE → UNDER_OFFER → SOLD/WITHDRAWN`).
- **LandVerification** — one per listing: district, municipality, ward, kitta, sheet, owner citizenship number, four document keys, lalpurja SHA-256, four checklist booleans, status, reviewer (`verifiedByUserId`), timestamps, rejection reason. Unique on parcel identifiers; FKs restricted so provenance can't be cascade-deleted.
- **InquiryThread** — parcel-bound, unique per `(listingId, buyerId)`, with buyer and owner participants.
- **Message** — text and/or private attachment key, sender, append-only ordering.
- **Offer** — amount/terms/status row exists for future structured offers (no offers API yet).
- **ListingPhoto** — listing photo keys with caption and sort order.

### Landing page renderer

`src/app/page.tsx` + `src/components/LandWorld.tsx`:

- Full-screen scroll experience with four `data-world-section` sections sized with `100svh` (no mobile URL-bar reflow; one screen per step).
- Camera progress is anchored to section centers via `ResizeObserver`, not document height, so section sizing changes can't desync the scroll; damping is frame-rate independent (`THREE.MathUtils.damp`).
- Assets are bundled in `public/`: `models/Horse.glb`, `Parrot.glb`, `Flamingo.glb`, `Stork.glb`, `textures/grasslight-big.jpg`; terrain and parcels are procedural.
- Mobile GPUs get reduced DPR, smaller terrain grid, fewer trees, no dust motes and lower texture anisotropy; the canvas pauses when the tab is hidden and releases the GL context on unmount.
- Live stats are fetched from `/api/stats` and rendered once available; if the fetch fails the stats line is omitted rather than showing placeholder numbers.

### Security model

- Document reads: owner or DB-verified admin only, 60-second signed URLs, `private, no-store` responses.
- Listing payloads strip file keys and citizenship numbers; buyers see verification *outcomes*, not parcel identifiers or uploader keys.
- Admin-only routes re-check `user.role === 'ADMIN'`; ownership checks are done against DB rows, not request parameters.
- Signup can never self-assign admin; OTPs are hashed and attempt-capped; roles always come from the database.
- All API routes are region-pinned; session responses carry `private, no-store`; uploads validate file signatures and size, and buckets must be private.
- Known open hardening items (login/upload rate limiting, security headers, Nominatim caching) are tracked in [`tests/BUGS.md`](tests/BUGS.md).

---

## API surface

All handlers live under `src/app/api/`, all pin `preferredRegion = 'icn1'`.

| Method | Route | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/signup` | public | Create inactive `OWNER`/`BUYER` account, send activation OTP |
| `POST` | `/api/auth/verify-otp` | public | Verify activation OTP, activate account, set session cookie |
| `POST` | `/api/auth/resend-otp` | public | Resend activation OTP (60 s cooldown) |
| `POST` | `/api/auth/login` | public | Email + password sign-in (inactive accounts re-trigger OTP) |
| `POST` | `/api/auth/logout` | session | Clear session cookie |
| `GET` | `/api/auth/me` | session | Current user summary; 401 when signed out; `private, no-store` |
| `POST` | `/api/auth/forgot-password` | public | Send password-reset OTP (no user enumeration) |
| `POST` | `/api/auth/reset-password` | public | Reset password with OTP |
| `GET` | `/api/listings` | session | Role-scoped listings: admin sees all (+ filters), buyers see `LIVE` only (redacted identifiers), owners see their own |
| `POST` | `/api/listings` | owner | Validate documents, boundary, district binding and uniqueness; create pending listing + verification record |
| `GET` | `/api/listings/[id]/land-verification` | owner / admin | Verification record (without file keys/citizenship number) |
| `PUT` | `/api/listings/[id]/land-verification` | owner | Update verification details while listing is still `PENDING` |
| `GET` | `/api/listings/[id]/land-verification/documents/[type]` | owner / admin | 60-second signed URL for one document type |
| `POST` | `/api/listings/[id]/threads` | buyer / admin | Create or fetch the caller's inquiry thread for a `LIVE` listing |
| `GET` | `/api/threads` | session (non-admin) | Threads where the caller is buyer or owner, with latest message |
| `GET` | `/api/threads/[id]` | participants / admin | Thread with messages and signed photo URLs |
| `POST` | `/api/threads/[id]` | participants | Send a message (text and/or photo attachment key) |
| `PATCH` | `/api/admin/listings/[id]/land-verification` | admin | Sign the four-point checklist / verify / reject a land verification |
| `POST` | `/api/admin/verify` | admin | `APPROVE` (publish live) or `REJECT` (withdraw with reason) a listing |
| `POST` | `/api/uploads/land-title` | owner | Upload one private verification document |
| `POST` | `/api/uploads/listing-photo` | session | Upload one private listing/thread photo |
| `GET` | `/api/geo/search?q=` | public | Forward geocode via Nominatim (server-side) |
| `GET` | `/api/geo/reverse?lat=&lng=` | public | Reverse geocode via Nominatim (server-side) |
| `GET` | `/api/stats` | public | Aggregate public counters; edge + L1/L2 cached |

---

## Project structure

```
src/
  app/
    page.tsx                   # 3D scroll landing (LandWorld + live stats)
    layout.tsx, globals.css    # metadata, theme provider
    login/, signup/            # auth flows (OTP activation, password reset)
    dashboard/                 # role-scoped workspace: admin queue, owner listings, buyer browse
    list-parcel/               # owner listing wizard (documents → area → boundary)
    map/                       # parcel map view
    inbox/, inbox/[id]/        # inquiry threads
    api/                       # 21 route handlers (auth, listings, threads, admin, uploads, geo, stats)
  components/                  # LandWorld (Three.js), Leaflet maps, PlotBoundaryDrawer, theme
  lib/
    session.ts                 # JWT cookie, lazy minimal user lookup
    auth.ts                    # password hashing, OTP send/verify/reset
    landVerification.ts        # buckets, document validation/hashing, input parsing
    geoArea.ts, geoVerification.ts, district.ts, antiScam.ts  # boundary math, place matching, district canonicaliser, risk scoring
    http.ts                    # private, no-store JSON helper
    dbconnect.ts, supabaseAdmin.ts, redis.ts, email.ts
prisma/
  schema.prisma, migrations/   # 9 migrations
public/                        # bundled GLB models, textures, images
tests/
  static-checks.mjs            # fast source invariants (37 checks, no DB/server needed)
  district.mjs                 # Nepal district name matching unit cases (Devanagari ↔ English)
  smoke.mjs                    # runtime status/content checks
  latency.mjs                  # cold/warm TTFB, p50/p95 budgets, burst, region checks
  README.md, BUGS.md           # test docs and living bug audit
.github/workflows/
  ci.yml                       # install → prisma → tsc → static checks + unit tests → build
  latency.yml                  # nightly + manual production latency probe
docs/                          # static assets/screenshots
```

---

## Testing, CI & latency

See [`tests/README.md`](tests/README.md) for full details and env vars.

```bash
npm test               # 37 static checks + 21 district matching unit cases (no DB/server needed)
npm run test:smoke     # runtime checks — needs a server (SMOKE_BASE_URL, default localhost:3000)
npm run test:latency   # latency probe — needs a server (LATENCY_BASE_URL, default localhost:3000)
npx tsc --noEmit       # typecheck
npm run build          # production build
```

- **Static checks** guard the invariants that have broken before: every API route pins `icn1`, `/api/stats` is `force-dynamic` with CDN cache headers, all six session GET routes use `noStoreJson` (never bare `NextResponse.json`), upload buckets stay private, session code lazy-loads Prisma and never selects hash/OTP columns, landing sections use `100svh` and anchor camera progress to section centers, buyer listings redact parcel identifiers, Nominatim calls request English names, and the latency probe keeps its spike-retry and region diagnostics.
- **District unit cases** (`tests/district.mjs`) transpile `src/lib/district.ts` with the installed `typescript` package and verify all matching paths used by the listing district check: Devanagari ↔ English districts (`पर्सा जिल्ला` ↔ `Parsa`), suffix stripping, and common spelling aliases. Runs on Node 20 in CI.
- **Latency probe** measures a cold request (reported, not budgeted) plus 7 warm samples per endpoint, reporting TTFB p50/p95/max and payload bytes against p95 budgets (API ≤ 700 ms, pages ≤ 1500 ms), then a 6-request concurrent burst (≤ 2000 ms wall). It flags tiny-payload slow responses, high jitter, slow cold starts, single transient spikes (re-probed once; persistent spikes still fail) and API responses served outside `icn1`.
- **CI** (`.github/workflows/ci.yml`) runs on pushes/PRs to `main` and `next`: install → `prisma generate`/`validate` → `tsc --noEmit` → `npm test` (static checks + district unit cases) → build with dummy env (no live DB required).
- **Nightly latency** (`.github/workflows/latency.yml`) runs at 02:00 UTC and on manual dispatch against the production URL from the repository variable `LATENCY_BASE_URL` (`https://kitta-verified.vercel.app`), uploading `latency.json` as an artifact.

---

## Local development

### Prerequisites

- Node.js 20+ (CI uses Node 20)
- PostgreSQL — a Supabase project or local PostgreSQL
- A Supabase project with Storage enabled (for uploads/document reads)
- SMTP credentials are optional in development; OTP codes fall back to the server console

### Environment

Copy `.env.example` to `.env` and fill in:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Pooled Postgres URL (`?pgbouncer=true&connection_limit=10`) |
| `DIRECT_URL` | yes (migrations) | Direct/session Postgres URL used by Prisma migrations |
| `SUPABASE_URL` | yes | Supabase project URL (server-side) |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL for client SDK |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Server-only storage/database admin key |
| `SUPABASE_ANON_KEY` | yes | Supabase anon key |
| `JWT_SECRET` | yes | Session signing secret, minimum 16 chars (use 64 random chars in production) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | optional | OTP email delivery; falls back to console logging |
| `ENABLE_REDIS`, `REDIS_URL` | optional | Set `ENABLE_REDIS=true` with a `redis://` or `rediss://` URL for an L2 shared cache; otherwise the in-process LRU is used |

Private buckets `land-verification-private` and `listing-photos-private` are auto-created by the upload routes if missing and must stay private.

### Run

```bash
npm install            # postinstall runs prisma generate
npx prisma migrate deploy
npm run dev            # http://localhost:3000
```

### Build

```bash
npm run build
```

If routes were added/removed and the build complains about a stale `.next/types` reference, delete `.next` and `tsconfig.tsbuildinfo` before rebuilding.

---

## Deployment (Vercel)

1. **Apply migrations first** against the production database:
   ```bash
   npx prisma migrate deploy
   ```
2. **Push to `main`** — Vercel deploys automatically.
3. **Set production env vars** in Vercel: `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `JWT_SECRET`, SMTP settings, and optionally `ENABLE_REDIS`/`REDIS_URL`.
4. **Keep both storage buckets private.** The upload routes verify this on every run.
5. **Latency monitoring** — set the GitHub repository variable `LATENCY_BASE_URL` to the production URL to activate the nightly workflow (already configured for `https://kitta-verified.vercel.app`).
6. **Verify after deploy**:
   ```bash
   LATENCY_BASE_URL=https://kitta-verified.vercel.app npm run test:latency
   ```
   API routes should report region `icn1`; `/api/stats` should be edge-cached; session routes should return `Cache-Control: private, no-store`.

---

## Roadmap

- Report tickets + admin enforcement queue (freeze / revoke badge / ban)
- Terms of Service + Privacy Policy pages
- Structured offers API (amount/terms/state per thread — `Offer` model already exists in the schema)
- Listing photo galleries
- Rate limiting for login/signup and uploads; security headers; Nominatim response caching
- Payments (deliberately deferred until listing volume justifies escrow/KYC machinery)

## Contributing

Branch from `main`, keep changes focused, and ensure `npx tsc --noEmit`, `npm test` and `npm run build` pass before opening a PR. Admin-affecting changes should preserve the owner/admin-only document access model, and new API routes must stay region-pinned and use `noStoreJson` for session-dependent responses. Log discovered bugs in `tests/BUGS.md` before fixing them.
