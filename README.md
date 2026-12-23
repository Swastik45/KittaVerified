# KittaVerified — Verified Land Parcels, Nepal

A trust-first land marketplace for Nepal. Every parcel listing is **document-verified by a named admin before it can go live** — lalpurja (title deed), owner citizenship, naksha (napi) map, and land-tax clearance — then buyers and owners negotiate inside a parcel-bound message thread with photos, on a tamper-evident record.

> **Honest scope:** document verification is not a legal title guarantee. Legal transfer always happens at the Malpot office. Boundaries drawn on the map are labelled *owner-declared*, not survey-grade.

---

## Why this exists

Land deals in Nepal fail on trust: *is this kitta real, clear-titled, and truly the seller's?* KittaVerified answers that with a verification pipeline — checked identity, checked parcel documents, one-kit​ta-one-listing uniqueness, and an accountable verifier signature — instead of another listing board where sellers simply assert ownership in chat.

## Features

- **Lalpurja-first listing flow** — parcel identifiers and documents come first; the map then auto-locates the declared district/municipality, and the owner draws the boundary inside that area.
- **District binding (server-enforced)** — submission reverse-geocodes the polygon centroid and rejects plots drawn outside the declared district.
- **Private document vault** — citizenship, lalpurja, naksa, and tax documents live in a private Supabase bucket; reads are owner/admin-only via short-lived signed URLs. Sensitive identifiers (citizenship number, file keys) are never exposed in listing payloads.
- **Admin verification queue** — inspect private records, review all four documents, sign the four-point checklist (Malpot record, no-encumbrance, naksha verified, tax cleared). Publishing requires a completed verification.
- **Parcel uniqueness** — a district/municipality/ward/kitta can only be listed once, platform-wide.
- **Live marketplace** — verified parcels appear in buyer browse with asking price, land use, and a verification badge.
- **Parcel-bound inquiry threads** — buyers can only inquire on live listings; each thread (messages + photos + offers) is anchored to one parcel and two verified identities, append-only.
- **3D landing experience** — a procedural Three.js aerial flight over stylised Nepali terrain (Terai fields, terraced hills, snow ridge) with glowing parcels igniting as you scroll.

## Architecture

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router), React 18, TypeScript |
| Database | PostgreSQL via Prisma 5 (Supabase, pooler + `pgbouncer`) |
| Storage | Supabase Storage — private buckets, service-role uploads, signed reads |
| Auth | Email + password (bcrypt), OTP verification, httpOnly JWT session cookie; role always resolved from DB |
| Maps | Leaflet (drawn boundaries, GPS, place search via Nominatim server-side) |
| 3D | Three.js procedural terrain (`LandWorld`) — no external assets |
| Deployment | Vercel; API functions pinned to `icn1` (Seoul) next to the DB region |

### Data model (core)

- **User** — identity + role (`OWNER`, `BUYER`, `ADMIN`, …)
- **Plantation** (parcel listing) — parcel identifiers, declared boundary (GeoJSON), area, price, land use, verification status + listing lifecycle (`DRAFT → PENDING_REVIEW → LIVE → UNDER_OFFER → SOLD/WITHDRAWN`)
- **LandVerification** — the document checklist record: 4 document keys, sha256 of lalpurja, 4 verification booleans, verifier + timestamp (accountability)
- **InquiryThread / Message / Offer** — parcel-bound negotiation, append-only
- **ListingPhoto** — parcel photos

### Security model

- Document reads: owner or DB-authorized admin only, 60-second signed URLs, `Cache-Control: no-store`
- Listing payloads strip file keys and citizenship numbers; buyers see verification *outcomes*, not identifiers
- Append-only financial/evidence records (DB triggers block delete/update on ledger tables where present)
- Signup can never self-assign admin; role comes from the database row, never the token

## Local development

### Prerequisites
- Node.js 18+
- PostgreSQL (or a Supabase project)

### Environment

Copy `.env.example` to `.env` and set:

```env
DATABASE_URL=postgresql://...        # pooled connection (add ?pgbouncer=true&connection_limit=10)
DIRECT_URL=postgresql://...          # direct connection for migrations
SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_ANON_KEY=...
JWT_SECRET=<at least 16 characters>
SMTP_HOST=...  SMTP_PORT=587  SMTP_USER=...  SMTP_PASS=...  SMTP_FROM=...
```

### Run

```bash
npm install
npx prisma migrate deploy
npm run dev        # http://localhost:3000
```

### Build

```bash
npm run build
```

## Deployment (Vercel)

1. Apply migrations against the production database **before** deploying code that expects the new schema:
   ```bash
   npx prisma migrate deploy
   ```
2. Push to the production branch (`main`) — Vercel deploys automatically.
3. Ensure the private storage buckets exist or rely on the upload routes' auto-create (`land-verification-private` for documents, `listing-photos-private` for photos). Both must stay **private**.

## Project structure

```
src/
  app/
    page.tsx                 # 3D landing (LandWorld)
    dashboard/               # role-scoped marketplace + admin queue
    farmer/                  # owner listing wizard (documents first)
    inbox/                   # inquiry threads
    map/                     # parcel map
    api/
      plantations/           # listings CRUD + land-verification + threads
      admin/                 # verification review + publish/reject
      uploads/               # private document & photo uploads
      auth/                  # signup / login / OTP / session
  lib/                       # session, landVerification, geo, supabase, redis (L1 fallback)
  components/                # LandWorld (Three.js), Leaflet maps, boundary drawer
prisma/
  schema.prisma
  migrations/
```

## Roadmap

- Report tickets + admin enforcement queue (freeze / revoke badge / ban)
- Terms of Service + Privacy Policy pages
- Structured offers API (amount/terms/state per thread)
- Listing photo galleries
- Payments (deliberately deferred until listing volume justifies escrow/KYC machinery)

## Contributing

Branch from `main`, keep changes focused, and ensure `npx tsc --noEmit` and `npm run build` pass before opening a PR. Admin-affecting changes should preserve the owner/admin-only document access model.
