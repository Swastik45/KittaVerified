#!/usr/bin/env node
/**
 * Per-route structure, session handling, CSP, and 3D isolation test suite.
 * Run: npm run test:routes
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

console.log('\nRoutes & Session Security Test Suite\n');

const REQUIRED_PAGE_ROUTES = [
  'src/app/page.tsx',
  'src/app/valley/page.tsx',
  'src/app/legal/page.tsx',
  'src/app/converter/page.tsx',
  'src/app/login/page.tsx',
  'src/app/signup/page.tsx',
  'src/app/dashboard/page.tsx',
  'src/app/map/page.tsx',
  'src/app/list-parcel/page.tsx',
  'src/app/inbox/page.tsx',
  'src/app/inbox/[id]/page.tsx',
  'src/app/guide/[slug]/page.tsx',
];

for (const route of REQUIRED_PAGE_ROUTES) {
  test(`route exists: ${route}`, () => {
    assert.equal(existsSync(join(ROOT, route)), true);
  });
}

test('next.config.mjs allows unpkg.com in both script-src and style-src (for leaflet-draw)', () => {
  const cfg = readFileSync(join(ROOT, 'next.config.mjs'), 'utf8');
  assert.match(cfg, /script-src[^"]*https:\/\/unpkg\.com/);
  assert.match(cfg, /style-src[^"]*https:\/\/unpkg\.com/);
});

test('useSession normalizes roles case-insensitively and redirects only on 401/403', () => {
  const src = readFileSync(join(ROOT, 'src/hooks/useSession.ts'), 'utf8');
  assert.match(src, /toUpperCase\(\)/);
  assert.match(src, /res\.status === 401 \|\| res\.status === 403/);
});

test('dashboard, map, inbox, and thread pages redirect to /login only on 401/403', () => {
  for (const rel of [
    'src/app/dashboard/page.tsx',
    'src/app/map/page.tsx',
    'src/app/inbox/page.tsx',
    'src/app/inbox/[id]/page.tsx',
  ]) {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    assert.match(src, /userRes\.status === 401 \|\| userRes\.status === 403/, `${rel} missing 401/403 guard`);
  }
});

test('dashboard shows loading session state before role resolution', () => {
  const src = readFileSync(join(ROOT, 'src/app/dashboard/page.tsx'), 'utf8');
  assert.match(src, /\[ LOADING SESSION \]/);
});

test('login and signup clear stale session cache and use router.replace', () => {
  for (const rel of ['src/app/login/page.tsx', 'src/app/signup/page.tsx']) {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    assert.match(src, /clearSessionCache\(\)/);
    assert.match(src, /writeSessionCache\(SESSION_USER_CACHE_KEY/);
    assert.match(src, /router\.replace\('\/dashboard'\)/);
  }
});

test('converter keeps signed-in users inside AppHeader without forcing login', () => {
  const src = readFileSync(join(ROOT, 'src/app/converter/page.tsx'), 'utf8');
  assert.match(src, /useSession\(\{\s*redirectToLogin:\s*false\s*\}\)/);
  assert.match(src, /<AppHeader/);
});

test('buyers can view /map in both map page and AppHeader', () => {
  const mapSrc = readFileSync(join(ROOT, 'src/app/map/page.tsx'), 'utf8');
  const headerSrc = readFileSync(join(ROOT, 'src/components/layout/AppHeader.tsx'), 'utf8');
  assert.doesNotMatch(mapSrc, /if \(isBuyerRole\(profile\.role\)\)/);
  assert.match(headerSrc, /isOwner \|\| isAdmin \|\| isBuyer/);
});

test('3D LandWorld uses modular InstancedMesh forest and no forceContextLoss', () => {
  const src = readFileSync(join(ROOT, 'src/components/LandWorld.tsx'), 'utf8');
  const forest = readFileSync(join(ROOT, 'src/components/world/valleyForest.ts'), 'utf8');
  assert.match(src, /buildInstancedForest/);
  assert.match(forest, /new THREE\.InstancedMesh/);
  assert.doesNotMatch(src, /forceContextLoss\(/);
});

test('landing page and legal page expose Swastik Paudel contact details', () => {
  const home = readFileSync(join(ROOT, 'src/app/page.tsx'), 'utf8');
  const contact = readFileSync(join(ROOT, 'src/components/landing/ContactSection.tsx'), 'utf8');
  const legal = readFileSync(join(ROOT, 'src/app/legal/page.tsx'), 'utf8');
  assert.match(home, /ContactSection/);
  assert.match(contact, /Swastik Paudel/);
  assert.match(contact, /9767929476/);
  assert.match(contact, /psamarpaudel@gmail\.com/);
  assert.match(legal, /Swastik Paudel/);
});

console.log(`\nRoutes & session security results: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
