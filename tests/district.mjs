#!/usr/bin/env node
/**
 * Unit cases for Nepal district name matching (`src/lib/district.ts`).
 * Loads the TypeScript source through the installed `typescript` compiler so
 * the test runs on Node 20 (CI) without a separate build step.
 *
 * Regression: Nominatim returned "पर्सा जिल्ला" while the owner typed
 * "Parsa", and the old ASCII-only normaliser rejected a legitimate plot.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const source = readFileSync(join(ROOT, 'src/lib/district.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const mod = { exports: {} };
new Function('exports', 'module', outputText)(mod.exports, mod);
// The new dynamic district.ts exports: findNepalDistrict, districtsMatch,
// canonicalDistrictName, and NEPAL_DISTRICTS (the fallback map).
const { findNepalDistrict, districtsMatch, canonicalDistrictName } = mod.exports;

const cases = [
  // [detected (Nominatim), declared (form), expected]
  ['पर्सा जिल्ला', 'Parsa', true],
  ['Parsa District', 'Parsa', true],
  ['पर्सा जिल्ला', 'पर्सा', true],
  ['Parsa', 'पर्सा जिल्ला', true],
  ['Bara District', 'Parsa', false],
  ['बारा जिल्ला', 'Parsa', false],
  ['Makawanpur', 'Makwanpur District', true],
  ['धनुषा जिल्ला', 'Dhanusa', true],
  ['Dhanusha', 'Dhanusa', true],
  ['काठमाडौं जिल्ला', 'Kathmandu', true],
  ['Kapilbastu', 'Kapilvastu', true],
  ['पाँचथर जिल्ला', 'Panchthar', true],
  ['काभ्रेपलाञ्चोक जिल्ला', 'Kavrepalanchok', true],
  ['Dang Deukhuri', 'Dang', true],
  ['Rukum West', 'पश्चिम रुकुम', true],
  ['रुकुम पूर्व जिल्ला', 'Rukum East', true],
  ['Nawalparasi West', 'Parasi', true],
  ['Chitawan', 'Chitwan', true],
  ['Bardia', 'Bardiya', true],
  ['अज्ञात जिल्ला', 'Parsa', null],
  ['Parsa', 'Unknownplace', false],
];

let failed = 0;
for (const [detected, declared, expected] of cases) {
  const got = districtsMatch(detected, declared);
  const ok = got === expected;
  if (!ok) failed++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${JSON.stringify(detected)} vs ${JSON.stringify(declared)} -> ${got} (expected ${expected})` +
      (ok ? '' : `  [${findNepalDistrict(detected)} | ${findNepalDistrict(declared)}]`)
  );
}

console.log(failed ? `\nDistrict matching: ${failed} failure(s)` : `\nDistrict matching: all ${cases.length} cases passed`);
process.exitCode = failed ? 1 : 0;