#!/usr/bin/env node
/**
 * Lighthouse performance runner for KittaVerified.
 * Usage:
 *   npm run test:lighthouse                                    (tests https://kitta-verified.vercel.app, mobile)
 *   LIGHTHOUSE_URL=http://127.0.0.1:3000 npm run test:lighthouse
 *   LIGHTHOUSE_DESKTOP=1 npm run test:lighthouse
 *   MIN_PERF=80 npm run test:lighthouse
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const URL = process.argv[2] || process.env.LIGHTHOUSE_URL || 'https://kitta-verified.vercel.app';
const IS_DESKTOP = process.env.LIGHTHOUSE_DESKTOP === '1';
const MIN_PERF = Number(process.env.MIN_PERF || 0);
const OUT_FILE = join(process.cwd(), 'tests', '.lighthouse-report.json');

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const chromePath = chromeCandidates.find((p) => existsSync(p));
if (!chromePath) {
  console.error('Could not find Chrome/Edge executable. Set CHROME_PATH and re-run.');
  process.exit(1);
}

const args = [
  '--yes',
  'lighthouse',
  URL,
  '--output=json',
  `--output-path=${OUT_FILE}`,
  '--only-categories=performance,accessibility,best-practices,seo',
  '--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage',
  '--quiet',
];
if (IS_DESKTOP) args.push('--preset=desktop');

console.log(`Running Lighthouse (${IS_DESKTOP ? 'desktop' : 'mobile'}) on ${URL} ...`);
const isWin = process.platform === 'win32';
const quotedArgs = isWin ? args.map((a) => (a.includes(' ') ? `"${a}"` : a)) : args;
execFileSync(isWin ? 'npx.cmd' : 'npx', quotedArgs, {
  stdio: 'inherit',
  shell: isWin,
  env: { ...process.env, CHROME_PATH: chromePath },
});

const report = JSON.parse(readFileSync(OUT_FILE, 'utf8'));
const pct = (cat) => Math.round((report.categories[cat]?.score ?? 0) * 100);

console.log('\n=== Lighthouse Scores ===');
console.log(`  Performance:    ${pct('performance')}`);
console.log(`  Accessibility:  ${pct('accessibility')}`);
console.log(`  Best Practices: ${pct('best-practices')}`);
console.log(`  SEO:            ${pct('seo')}`);

console.log('\n=== Core Web Vitals ===');
for (const id of [
  'first-contentful-paint',
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
  'speed-index',
  'server-response-time',
]) {
  const audit = report.audits[id];
  if (audit) {
    console.log(`  ${audit.title.padEnd(28)} ${audit.displayValue ?? audit.numericValue}`);
  }
}

console.log('\n=== Top Opportunities / Diagnostics ===');
const opps = Object.values(report.audits)
  .filter((a) => a && a.score !== null && a.score < 0.9 && (a.details?.overallSavingsMs > 0 || a.details?.overallSavingsBytes > 0 || a.id === 'mainthread-work-breakdown' || a.id === 'long-tasks'))
  .sort((a, b) => (b.details?.overallSavingsMs ?? 0) - (a.details?.overallSavingsMs ?? 0))
  .slice(0, 8);

for (const a of opps) {
  const ms = a.details?.overallSavingsMs ? `${Math.round(a.details.overallSavingsMs)} ms` : '';
  const kb = a.details?.overallSavingsBytes ? `${(a.details.overallSavingsBytes / 1024).toFixed(1)} KiB` : '';
  const extra = [a.displayValue, ms, kb].filter(Boolean).join(' | ');
  console.log(`  - ${a.title}${extra ? ` (${extra})` : ''}`);
}

const perfScore = pct('performance');
if (MIN_PERF > 0 && perfScore < MIN_PERF) {
  console.error(`\nFAIL: Performance ${perfScore} < minimum budget ${MIN_PERF}`);
  process.exit(1);
}
console.log(`\nReport saved to ${OUT_FILE}`);
