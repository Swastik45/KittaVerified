#!/usr/bin/env node
/**
 * Runtime smoke tests against a running server.
 * Run locally:  npm run dev  (then)  npm run test:smoke
 * In CI with a deployed preview:  SMOKE_BASE_URL=https://... npm run test:smoke
 * Exits 0 with a WARN when no server is reachable (unless SMOKE_STRICT=1).
 *
 * Note: uses process.exitCode (never process.exit) so Node can close fetch
 * keep-alive handles cleanly — calling process.exit() with live handles
 * crashes on Windows (libuv UV_HANDLE_CLOSING assertion).
 */
const BASE = process.env.SMOKE_BASE_URL || 'http://localhost:3000';
const STRICT = process.env.SMOKE_STRICT === '1';
const TIMEOUT_MS = 15000;

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
}

async function get(path) {
  const res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

async function postJson(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

let unreachable = false;

try {
  // 1. Public & feature page routes
  for (const [path, label] of [
    ['/', 'landing page'],
    ['/legal', 'legal index'],
    ['/converter', 'unit converter'],
    ['/valley', '3D valley demo'],
    ['/login', 'login page'],
    ['/signup', 'signup page'],
    ['/guide/privacy', 'privacy dossier'],
    ['/guide/malpot', 'malpot dossier'],
  ]) {
    const res = await get(path);
    check(`${label} (${path}) responds 200`, res.status === 200, `status ${res.status}`);
    if (path === '/') {
      check('landing shows KittaVerified brand', res.text.includes('KittaVerified'));
      check('landing shows Swastik Paudel contact', res.text.includes('Swastik Paudel'));
      const csp = res.headers.get('content-security-policy') || '';
      check('CSP allows unpkg.com in script-src', /script-src[^;]*https:\/\/unpkg\.com/.test(csp));
    }
  }

  // 2. API health & auth guard
  const stats = await get('/api/stats');
  check('/api/stats responds 200', stats.status === 200, `status ${stats.status}`);
  check('/api/stats returns liveListings number', typeof stats.json?.liveListings === 'number');

  const me = await get('/api/auth/me');
  check(
    'unauthenticated /api/auth/me is 401 with authenticated:false',
    me.status === 401 && me.json?.authenticated === false,
    `status ${me.status}`
  );

  // 3. Contact API validation & honeypot (safe — sends NO real email)
  const badContact = await postJson('/api/contact', {
    name: 'A',
    contact: 'bad',
    topic: 'General question',
    message: 'short',
  });
  check('POST /api/contact rejects invalid payload with 400', badContact.status === 400, `status ${badContact.status}`);

  const botContact = await postJson('/api/contact', {
    name: 'Bot Check',
    contact: '9767929476',
    topic: 'General question',
    message: 'Automated smoke check using honeypot trap.',
    website: 'https://honeypot.invalid',
  });
  check('POST /api/contact silently accepts honeypot trap with 200', botContact.status === 200 && botContact.json?.ok === true, `status ${botContact.status}`);
} catch (err) {
  unreachable = true;
  const msg = err?.cause?.message || err?.message || 'connection failed';
  if (STRICT) {
    console.log(`FAIL  smoke target unreachable: ${BASE} (${msg})`);
    process.exitCode = 1;
  } else {
    console.log(`WARN  smoke target unreachable: ${BASE} (${msg}). Start the server (npm run dev) or set SMOKE_BASE_URL. Skipping.`);
    process.exitCode = 0;
  }
}

if (!unreachable) {
  console.log(failures.length ? `\nSmoke: ${failures.length} failure(s)` : '\nSmoke: all checks passed');
  process.exitCode = failures.length > 0 ? 1 : 0;
}
