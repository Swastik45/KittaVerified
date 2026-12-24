# Tests & CI

```
tests/
  BUGS.md            # living bug audit (frontend + backend, severity-ranked)
  static-checks.mjs  # fast source assertions — runs in CI, no DB needed
  smoke.mjs          # runtime checks against a running server
.github/workflows/ci.yml   # pipeline: install → prisma → typecheck → static tests → build
```

## Run locally

```bash
npm test             # static checks (seconds, no server/DB needed)
npm run test:smoke   # runtime smoke — needs `npm run dev` running (or set SMOKE_BASE_URL)
npx tsc --noEmit     # typecheck (also part of CI)
```

## CI pipeline

Every push/PR to `main` (and `next`) runs `.github/workflows/ci.yml`:

1. `npm ci`
2. `npx prisma generate` + `npx prisma validate`
3. `npx tsc --noEmit`
4. `node tests/static-checks.mjs`
5. `npm run build` (dummy env — no DB required at build time; `/api/stats` is `force-dynamic`)

## Adding checks

- **Invariant/regression checks** → add to `static-checks.mjs` (keep them fast and deterministic).
- **Endpoint behaviour** → add to `smoke.mjs` (public endpoints only; authenticated flows need a seeded test user — future work).
- **Found a bug?** Log it in `BUGS.md` with severity + repro before fixing; flip status to `FIXED` with the commit reference.
