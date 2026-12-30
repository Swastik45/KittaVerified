#!/usr/bin/env node
/**
 * Static checks: fast, dependency-free source assertions for CI.
 * Run: npm test
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');
const failures = [];
const passes = [];

function check(name, ok, detail = '') {
  if (ok) passes.push(name);
  else failures.push(detail ? `${name} — ${detail}` : name);
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.(ts|tsx)$/.test(entry.name)) yield full;
  }
}

// 1. No legacy naming in src (post-pivot invariants)
const legacyPattern = /carbon\s*credit|FARMER|BUSINESS|plantation/i;
const offenders = [];
for (const file of walk(SRC)) {
  const text = readFileSync(file, 'utf8');
  if (legacyPattern.test(text)) offenders.push(file.replace(ROOT, ''));
}
check('no legacy strings in src (carbon-credit/FARMER/BUSINESS/plantation)', offenders.length === 0, offenders.join(', '));

// 2. tsconfig target is not deprecated ES5
const tsconfig = JSON.parse(readFileSync(join(ROOT, 'tsconfig.json'), 'utf8'));
check('tsconfig target is ES2017+', /^es(2017|2018|2019|2020|2021|2022)$/i.test(tsconfig.compilerOptions?.target ?? ''), `got ${tsconfig.compilerOptions?.target}`);

// 3. Preferred region pinned on hot API routes (DB region: ap-south-1 / Mumbai)
for (const route of ['src/app/api/listings/route.ts', 'src/app/api/threads/route.ts', 'src/app/api/auth/me/route.ts']) {
  const text = readFileSync(join(ROOT, route), 'utf8');
  check(`${route} pins bom1 region`, text.includes("preferredRegion = 'bom1'"));
}

// 4. Stats route is dynamic (no DB at build time)
const stats = readFileSync(join(ROOT, 'src/app/api/stats/route.ts'), 'utf8');
check('stats route is force-dynamic', stats.includes("dynamic = 'force-dynamic'"));

// 5. .env.example documents every env key used in code docs (spot check)
const envExample = existsSync(join(ROOT, '.env.example')) ? readFileSync(join(ROOT, '.env.example'), 'utf8') : '';
for (const key of ['DATABASE_URL', 'DIRECT_URL', 'JWT_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
  check(`.env.example documents ${key}`, envExample.includes(key));
}

// 6. Cookie-reading routes must be force-dynamic (no build-time prerender attempts)
for (const route of [
  'src/app/api/threads/route.ts',
  'src/app/api/threads/[id]/route.ts',
  'src/app/api/listings/route.ts',
  'src/app/api/auth/me/route.ts',
]) {
  const text = readFileSync(join(ROOT, route), 'utf8');
  check(`${route} is force-dynamic`, text.includes("dynamic = 'force-dynamic'"));
}

// 7. Every API route runs beside the Mumbai DB (bom1). Unpinned routes execute in
//    Vercel's default US region and turn tiny fetches into 1s+ round-trips.
const apiRoot = join(ROOT, 'src', 'app', 'api');
const unpinned = [];
const apiRoutes = [];
(function collect(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collect(full);
    else if (entry.name === 'route.ts') apiRoutes.push(full);
  }
})(apiRoot);
for (const file of apiRoutes) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes("preferredRegion = 'bom1'")) unpinned.push(file.slice(ROOT.length));
}
check(`all ${apiRoutes.length} API routes pin preferredRegion = 'bom1'`, unpinned.length === 0, unpinned.join(', '));

// 8. Landing stats endpoint is CDN-cacheable and never cached as an error
const statsRoute = readFileSync(join(ROOT, 'src/app/api/stats/route.ts'), 'utf8');
check('stats route sets s-maxage CDN cache', statsRoute.includes('s-maxage='));
check('stats route error path is no-store', statsRoute.includes("'Cache-Control': 'no-store'"));

// 9. Private buckets only — landing-photo + land-verification uploads must not create public buckets
const uploadSources = [
  readFileSync(join(ROOT, 'src/app/api/uploads/land-title/route.ts'), 'utf8'),
  readFileSync(join(ROOT, 'src/app/api/uploads/listing-photo/route.ts'), 'utf8'),
];
check('upload buckets are private', uploadSources.every((s) => s.includes('public: false')));
check('no getPublicUrl usage in uploads', uploadSources.every((s) => !s.includes('getPublicUrl')));

// 8. Landing scroll stability: sections use stable svh units (dvh grows/shrinks
//    with the mobile URL bar → phantom extra scroll + reflow while scrolling)
const landing = readFileSync(join(ROOT, 'src/app/page.tsx'), 'utf8');
check('landing sections use stable 100svh (not 100dvh/100vh)', landing.includes('100svh') && !landing.includes('[100dvh]'));
const valley = readFileSync(join(ROOT, 'src/app/valley/page.tsx'), 'utf8');
check('3D valley demo mounts open-world HUD and minimap', valley.includes('ValleyMinimap') && valley.includes('waypoints'));
check('landing has no hard opacity clamps (no scroll pops)', !landing.includes('opacity = 1;'));

// 9. LandWorld open-world scene regressions
const landWorld = readFileSync(join(ROOT, 'src/components/LandWorld.tsx'), 'utf8');
const valleyEnv = readFileSync(join(ROOT, 'src/components/world/valleyEnvironment.ts'), 'utf8');
const valleyForest = readFileSync(join(ROOT, 'src/components/world/valleyForest.ts'), 'utf8');
check('LandWorld uses modular free-roam player controller', landWorld.includes('createPlayerController('));
check('scroll damping is frame-rate independent', landWorld.includes('MathUtils.damp('));
check(
  'LandWorld uses Kathmandu Valley landmarks and instanced forest',
  landWorld.includes('buildPlayerScaledStupa(') &&
    landWorld.includes('buildPlayerScaledPagoda(') &&
    landWorld.includes('buildHimalayanRange(') &&
    landWorld.includes('buildPlayerScaledBridge(') &&
    landWorld.includes('buildInstancedForest(') &&
    valleyForest.includes('InstancedMesh')
);
check(
  'valley renderer enables PMREM IBL and atmospheric distance fog',
  valleyEnv.includes('PMREMGenerator') && valleyEnv.includes('FogExp2')
);

// 10. Session resolution lazily imports Prisma (logged-out requests / 401s
//     must not pay the Prisma client cold-start cost) and only selects safe columns
const sessionLib = readFileSync(join(ROOT, 'src/lib/session.ts'), 'utf8');
check('session.ts lazy-loads Prisma', sessionLib.includes("await import('@/lib/dbconnect')") && !sessionLib.includes("import prisma from '@/lib/dbconnect'"));
check('session.ts never selects password/OTP columns', !sessionLib.includes('passwordHash') && !sessionLib.includes('otpCodeHash'));

// 11. Latency probe has spike retry + region diagnostics
const latencyProbe = readFileSync(join(ROOT, 'tests/latency.mjs'), 'utf8');
check('latency probe retries transient spikes', latencyProbe.includes('spikeThreshold') && latencyProbe.includes('retryMs'));
check('latency probe reports Vercel region', latencyProbe.includes('x-vercel-id') && latencyProbe.includes('EXPECT_REGION'));

// 12. Session-dependent GET routes return every path (incl. 401/403/404/500)
//     via noStoreJson -> Cache-Control: private, no-store. Next's default
//     "public, max-age=0, must-revalidate" must never leak onto them.
const httpLib = readFileSync(join(ROOT, 'src/lib/http.ts'), 'utf8');
check('http helper sends private, no-store', httpLib.includes("'Cache-Control': 'private, no-store'"));
const sessionGetRoutes = [];
const bareJsonRoutes = [];
for (const file of apiRoutes) {
  const text = readFileSync(file, 'utf8');
  if (!/export async function GET/.test(text) || !text.includes('getUserFromRequest')) continue;
  const rel = file.slice(ROOT.length);
  sessionGetRoutes.push(rel);
  if (text.includes('NextResponse.json(')) bareJsonRoutes.push(rel);
}
check(
  `all ${sessionGetRoutes.length} session GET routes use noStoreJson (no bare NextResponse.json)`,
  sessionGetRoutes.length >= 6 && bareJsonRoutes.length === 0,
  bareJsonRoutes.join(', ')
);

// 13. Buyers must never receive parcel registry identifiers or reviewer-only
//     fields from the listings endpoint (owner/admin keep the full record).
const listingsRoute = readFileSync(join(ROOT, 'src/app/api/listings/route.ts'), 'utf8');
check(
  'listings GET hides parcel registry id from buyers',
  listingsRoute.includes('...(isBuyer ? {} : { landParcelId })')
);

// 14. District matching uses districtsMatch (no ASCII-only normaliser)
check(
  'listings district check uses districtsMatch (no ASCII-only normaliser)',
  listingsRoute.includes('districtsMatch(detected, declaredDistrict)') && !listingsRoute.includes('function normalizeDistrict(')
);
const nominatimFiles = [
  'src/app/api/listings/route.ts',
  'src/app/api/geo/search/route.ts',
  'src/app/api/geo/reverse/route.ts',
  'src/lib/geoVerification.ts',
];
const missingAcceptLanguage = nominatimFiles.filter(
  (f) => !readFileSync(join(ROOT, f), 'utf8').includes("'accept-language': 'en'")
);
check('all Nominatim requests ask for English names', missingAcceptLanguage.length === 0, missingAcceptLanguage.join(', '));

// 15. Persistent 3D world never unmounts across '/' <-> inner routes (zero black flash)
const persistentWorld = readFileSync(join(ROOT, 'src/components/layout/PersistentWorld.tsx'), 'utf8');
check(
  'PersistentWorld keeps landing pure 2D (3D lives on-demand at /valley)',
  !persistentWorld.includes('LandWorld') && valley.includes('LandWorld')
);
check(
  'LandWorld uses refs for callbacks so prop updates never rebuild WebGL',
  landWorld.includes('onTelemetryRef.current = onTelemetry') && landWorld.includes('}, []);')
);
check(
  'landing page delegates LandWorld to RootLayout PersistentWorld',
  !landing.includes('<LandWorld')
);

// 16. Public geo routes use L1/L2 cache + CDN s-maxage (errors remain no-store)
for (const geoRoute of ['src/app/api/geo/search/route.ts', 'src/app/api/geo/reverse/route.ts']) {
  const text = readFileSync(join(ROOT, geoRoute), 'utf8');
  check(
    `${geoRoute} caches responses (L1/L2 + s-maxage)`,
    text.includes('getCache(') && text.includes('setCache(') && text.includes('s-maxage=') && text.includes("'no-store'")
  );
}

// 17. next.config.mjs enables compression, immutable 3D asset caching, and security headers
const nextConfig = readFileSync(join(ROOT, 'next.config.mjs'), 'utf8');
check(
  'next.config.mjs sets immutable cache for models/textures and security headers',
  nextConfig.includes('immutable') && nextConfig.includes('models|textures') && nextConfig.includes('X-Content-Type-Options')
);

// 18. Backend anti-abuse guardrails on parcel submission
check(
  'listings POST rejects duplicate lalpurja SHA-256 hashes',
  listingsRoute.includes('where: { lalpurjaSha256 }') && listingsRoute.includes('status: 409')
);
check(
  'listings POST checks polygon overlap against existing active/pending parcels',
  listingsRoute.includes('polygonsOverlap(boundary.polygon, existingPoly)')
);
check(
  'listings POST stores server-computed polygon centroid',
  listingsRoute.includes('latitude: serverCentroid.lat') && listingsRoute.includes('longitude: serverCentroid.lng')
);

// 19. XSS escaping & strict HTTP security headers
const parcelMapClient = readFileSync(join(ROOT, 'src/components/map/ParcelMapClient.tsx'), 'utf8');
check(
  'ParcelMapClient escapes Leaflet popup HTML',
  parcelMapClient.includes('escapeHtml(plot.title)') && parcelMapClient.includes('escapeHtml(plot.locationName)')
);
check(
  'next.config.mjs sets HSTS, DENY framing, Permissions-Policy, and CSP',
  nextConfig.includes('Strict-Transport-Security') &&
    nextConfig.includes("value: 'DENY'") &&
    nextConfig.includes('Permissions-Policy') &&
    nextConfig.includes('Content-Security-Policy')
);

// 20. CSRF Origin guard middleware for state-changing API routes
const middlewareExists = existsSync(join(ROOT, 'src/middleware.ts'));
const middlewareSrc = middlewareExists ? readFileSync(join(ROOT, 'src/middleware.ts'), 'utf8') : '';
check(
  'middleware.ts enforces same-origin CSRF guard on state-changing /api routes',
  middlewareExists &&
    middlewareSrc.includes("matcher: '/api/:path*'") &&
    middlewareSrc.includes('status: 403') &&
    middlewareSrc.includes("request.headers.get('origin')")
);

// 21. Session JWT hardening: explicit HS256 algorithm and >=32-char secret floor
check(
  'session.ts pins HS256 algorithm and enforces >=32-char JWT secret',
  sessionLib.includes("algorithms: ['HS256']") &&
    sessionLib.includes("algorithm: 'HS256'") &&
    sessionLib.includes('length < 32')
);

console.log(`\nStatic checks: ${passes.length} passed, ${failures.length} failed`);
for (const p of passes) console.log(`  PASS  ${p}`);
for (const f of failures) console.log(`  FAIL  ${f}`);

process.exit(failures.length > 0 ? 1 : 0);