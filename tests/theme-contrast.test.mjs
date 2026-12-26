#!/usr/bin/env node
/**
 * Theme & contrast regression test suite.
 * Prevents broken Tailwind v3 opacity modifiers, missing darkMode config,
 * stale valley/scene links, and light/dark parity regressions across all pages.
 * Run: npm run test:theme
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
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

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkFiles(full));
    else if (/\.(tsx?|mjs|css)$/.test(entry)) out.push(full);
  }
  return out;
}

const SRC_FILES = walkFiles(join(ROOT, 'src'));

console.log('\nTheme & Contrast Test Suite\n');

test("tailwind.config.js uses darkMode: 'class'", () => {
  const cfg = readFileSync(join(ROOT, 'tailwind.config.js'), 'utf8');
  assert.match(cfg, /darkMode:\s*['"]class['"]/);
});

test('globals.css defines archival light and dark CSS tokens', () => {
  const css = readFileSync(join(ROOT, 'src/app/globals.css'), 'utf8');
  assert.match(css, /--bg:\s*#f4efe4/i);
  assert.match(css, /--bg:\s*#08130e/i);
});

test('no invalid Tailwind v3 dark hex opacity modifiers (/72, /78, /82, /84, /86, /88, /92, /98)', () => {
  const bad = [];
  const re = /(?:bg|text|border)-\[#[0-9a-fA-F]+\]\/(72|78|82|84|86|88|92|98)\b/g;
  for (const file of SRC_FILES) {
    const content = readFileSync(file, 'utf8');
    const matches = content.match(re);
    if (matches) bad.push(`${file.replace(ROOT, '')}: ${matches.join(', ')}`);
  }
  assert.equal(bad.length, 0, bad.join(' | '));
});

test('no stale "Back to scene", "Back to valley", or "/?stop=" links anywhere in src', () => {
  const bad = [];
  const re = /Back to scene|Back to valley|\?stop=|Continue to Scene/i;
  for (const file of SRC_FILES) {
    const content = readFileSync(file, 'utf8');
    if (re.test(content)) bad.push(file.replace(ROOT, ''));
  }
  assert.equal(bad.length, 0, bad.join(', '));
});

test('no dead href="#" placeholders anywhere in src', () => {
  const bad = [];
  for (const file of SRC_FILES) {
    const content = readFileSync(file, 'utf8');
    if (/href=["']#["']/.test(content)) bad.push(file.replace(ROOT, ''));
  }
  assert.equal(bad.length, 0, bad.join(', '));
});

const LIGHT_DARK_PAGES = [
  'src/app/page.tsx',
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

for (const rel of LIGHT_DARK_PAGES) {
  test(`${rel} supports both light (#f4efe4) and dark (#08130e) ground`, () => {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    assert.match(src, /bg-\[#f4efe4\]/);
    assert.match(src, /dark:bg-\[#08130e\]/);
  });
}

test('AppHeader includes LandingThemeToggle and light/dark tokens', () => {
  const src = readFileSync(join(ROOT, 'src/components/layout/AppHeader.tsx'), 'utf8');
  assert.match(src, /LandingThemeToggle/);
  assert.match(src, /dark:bg-\[#08130e\]/);
  assert.match(src, /bg-\[#f4efe4\]/);
});

test('Dashboard widgets (Metrics, OwnerParcels, BuyerListings, AdminQueue) support light/dark', () => {
  for (const rel of [
    'src/components/dashboard/DashboardMetrics.tsx',
    'src/components/dashboard/OwnerParcels.tsx',
    'src/components/dashboard/BuyerListings.tsx',
    'src/components/dashboard/AdminQueue.tsx',
  ]) {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    assert.match(src, /bg-\[#faf7f0\]/, `${rel} missing light card surface`);
    assert.match(src, /dark:bg-\[#0d1d16\]/, `${rel} missing dark card surface`);
  }
});

test('Map widgets (PlotBoundaryDrawer, ParcelMapClient) support light/dark', () => {
  for (const rel of [
    'src/components/map/PlotBoundaryDrawer.tsx',
    'src/components/map/ParcelMapClient.tsx',
  ]) {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    assert.match(src, /dark:/, `${rel} missing dark variants`);
    assert.match(src, /#0e2418/, `${rel} missing light ink`);
  }
});

test('guide/[slug]/page.tsx does not render ChapterReaderGate or prev/next chapter cards', () => {
  const src = readFileSync(join(ROOT, 'src/app/guide/[slug]/page.tsx'), 'utf8');
  assert.doesNotMatch(src, /ChapterReaderGate/);
  assert.doesNotMatch(src, /Previous chapter/);
  assert.doesNotMatch(src, /Next chapter/);
});

console.log(`\nTheme & contrast results: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
