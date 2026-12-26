# KittaVerified — Verified Land Parcels, Nepal

A trust-first land listing and document-verification platform for Nepal. Every parcel listing is **checked by a named admin before it can go live** — Lalpurja (title deed), owner citizenship, cadastral Naksha map, and land-tax clearance — then buyers and owners communicate inside a parcel-bound inquiry thread.

**Live demo:** [https://kitta-verified.vercel.app](https://kitta-verified.vercel.app)  
**Interactive 3D demo:** [https://kitta-verified.vercel.app/valley](https://kitta-verified.vercel.app/valley)

> **Honest scope:** KittaVerified is a personal/portfolio project exploring pre-transfer document review in Nepal. Document checks are not a legal title guarantee. Final due diligence, payment, and legal ownership transfer always happen in person at official Malpot & Napi offices.

---

## Highlights

- **Archival Light / Dark Design System** — Instant 0ms pure-2D landing page (`/`) styled like a Nepali land ledger (`#f4efe4` paper / `#08130e` slate-green, `#a83228` vermilion / `#e6b35a` brass), unified across `/`, `/legal`, `/guide/*`, `/converter`, `/login`, `/signup`, `/dashboard`, `/map`, `/list-parcel`, and `/inbox`.
- **On-Demand 3D Kathmandu Valley Demo (`/valley`)** — Isolated from the main landing page so `/` loads instantly. Uses Three.js with `THREE.InstancedMesh` batching, module-level GLB caching, parallel loading, and a step-by-step percentage loading screen.
- **Lalpurja-First Verification Pipeline** — Owners upload 4 required records (Lalpurja, Citizenship ID, Naksha, Tax Receipt) into private Supabase buckets; admins inspect via 60-second signed URLs and sign a 4-point checklist before any listing goes `LIVE`.
- **Spatial & Duplicate Integrity** — Server-enforced SHA-256 Lalpurja duplicate blocking, polygon overlap checks, area calculation (`Ropani–Aana–Paisa–Daam` & `Bigha–Kattha–Dhur`), and canonical English/Devanagari district matching across all 77 Nepal districts.
- **Live Contact System** — Hybrid direct contact (`tel:` / WhatsApp / `mailto:`) plus a rate-limited, honeypot-protected `POST /api/contact` endpoint backed by Nodemailer with XSS-safe HTML escaping.
- **SEO & Sharing** — Dynamic edge `1200×630` OpenGraph card (`/opengraph-image`), `sitemap.xml`, `robots.txt`, and full OG/Twitter metadata.

---

## Routes

| Route | Purpose |
|---|---|
| `/` | Pure-2D archival landing page with inline unit converter, workflow tabs, FAQ, and contact form |
| `/valley` | Standalone interactive 3D Kathmandu Valley fly-through (Three.js, loads on demand) |
| `/converter` | Nepal land unit & NPR rate converter (Hill, Terai, metric; keeps signed-in users inside `AppHeader`) |
| `/legal` | Full legal, privacy, verification, and Malpot boundary index |
| `/guide/[slug]` | Standalone policy dossiers (`scope`, `privacy`, `listing-rules`, `review-policy`, `guidelines`, `malpot`) |
| `/login`, `/signup` | Email/password auth, 6-digit OTP activation, password reset |
| `/dashboard` | Role-scoped workspace (`ADMIN` verification queue, `OWNER` parcel ledger, `BUYER` marketplace) |
| `/list-parcel` | Document-first listing wizard with Leaflet polygon drawing, GPS lock, and district binding |
| `/map` | Satellite / Street parcel boundary viewer & inspector (accessible to all signed-in roles) |
| `/inbox`, `/inbox/[id]` | Searchable parcel-bound inquiry ledger and message threads with photo attachments |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS (`darkMode: 'class'`) |
| Database | PostgreSQL (Supabase) via Prisma 5 (`DATABASE_URL` pooler + `DIRECT_URL` migrations) |
| Storage | Private Supabase Storage buckets (`land-verification-private`, `listing-photos-private`) |
| Auth & Security | bcrypt passwords, hashed 6-digit OTPs, HS256 HttpOnly JWT cookies, same-origin CSRF middleware, Redis/LRU rate limiting, strict CSP (`next.config.mjs`) |
| Maps & Geo | Leaflet + `leaflet-draw` (Satellite / Street), server-proxied Nominatim geocoding |
| 3D Demo | Three.js procedural terrain + instanced GLB models & textures (`/valley`) |
| Email | Nodemailer (`SMTP_*` env vars, with dev-console fallback) |
| Hosting | Vercel (all 22 API routes pinned to `preferredRegion = 'icn1'`) |

---

## Testing & Verification

All automated suites run with zero database or server required (`npm test`):

```bash
npm test                 # 118 checks: static (49), rate-limit (19), contact (9), theme (20), routes (21)
npm run test:ratelimit   # Rate limiter unit + route-wiring checks
npm run test:contact     # Contact validation, Nepali phone normalization, honeypot, XSS escaping
npm run test:theme       # darkMode config, invalid opacity guard, light/dark parity
npm run test:routes      # Route existence, CSP, 401/403 session guards, 3D isolation
npm run test:smoke       # 16 live HTTP/API/CSP checks (default http://localhost:3000)
npx tsc --noEmit         # TypeScript check
npm run build            # Production build
```

Run live smoke checks against production:
```powershell
$env:SMOKE_BASE_URL="https://kitta-verified.vercel.app"; $env:SMOKE_STRICT="1"; npm run test:smoke
```

---

## Local Development

```bash
npm install            # postinstall runs prisma generate
cp .env.example .env   # fill in Postgres, Supabase, JWT_SECRET (32+ chars), optional SMTP/Redis
npx prisma migrate deploy
npm run dev            # http://localhost:3000
```

### Key Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Pooled Postgres connection string |
| `DIRECT_URL` | yes (migrations) | Direct Postgres URL for Prisma migrations |
| `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Server-only storage access key |
| `SUPABASE_ANON_KEY` | yes | Supabase anon key |
| `JWT_SECRET` | yes | HS256 signing secret (32+ chars) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | optional | OTP & contact email delivery (logs to console in dev) |
| `CONTACT_EMAIL` | optional | Recipient override for `/api/contact` |
| `NEXT_PUBLIC_SITE_URL` | optional | Canonical URL for SEO metadata & CSRF origin check |
| `ENABLE_REDIS`, `REDIS_URL` | optional | Shared L2 rate-limit/cache store (falls back to in-memory LRU) |

---

## Contact

**Swastik Paudel**  
- Phone / WhatsApp: [+977 9767929476](https://wa.me/9779767929476)  
- Email: [psamarpaudel@gmail.com](mailto:psamarpaudel@gmail.com)
