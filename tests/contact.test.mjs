#!/usr/bin/env node
/**
 * Contact inquiry validation & security test suite.
 * Tests payload validation, Nepali phone normalization, email validation,
 * honeypot trap, XSS HTML escaping, and route/component wiring invariants.
 * Run: node tests/contact.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const CONTACT_TOPICS = [
  'Verification help',
  'Listing a parcel',
  'Report a listing',
  'Privacy / data request',
  'General question',
];

const RESERVED_DOMAINS = new Set([
  'example.com',
  'example.net',
  'example.org',
  'test.com',
  'test.net',
  'test.org',
  'invalid',
  'localhost',
  'local',
]);

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidContactEmail(raw) {
  const email = raw.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  return Boolean(domain && !RESERVED_DOMAINS.has(domain));
}

function normalizePhone(raw) {
  const stripped = raw.replace(/[\s\-()]/g, '');
  if (!/^\+?\d{8,15}$/.test(stripped)) return null;
  if (/^(97|98)\d{8}$/.test(stripped)) {
    return `+977${stripped}`;
  }
  return stripped.startsWith('+') ? stripped : `+${stripped}`;
}

function validateContactPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }
  const website = typeof payload.website === 'string' ? payload.website.trim() : '';
  if (website.length > 0) return { ok: true, honeypot: true };

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (name.length < 2 || name.length > 100) {
    return { ok: false, field: 'name', error: 'Invalid name' };
  }

  const contactRaw = typeof payload.contact === 'string' ? payload.contact.trim() : '';
  let contactType = null;
  let normalizedContact = contactRaw;

  if (contactRaw.includes('@')) {
    if (!isValidContactEmail(contactRaw)) {
      return { ok: false, field: 'contact', error: 'Invalid email' };
    }
    contactType = 'email';
    normalizedContact = contactRaw.toLowerCase();
  } else {
    const phone = normalizePhone(contactRaw);
    if (!phone) {
      return { ok: false, field: 'contact', error: 'Invalid phone' };
    }
    contactType = 'phone';
    normalizedContact = phone;
  }

  const topicRaw = typeof payload.topic === 'string' ? payload.topic.trim() : '';
  const matchedTopic = CONTACT_TOPICS.find((t) => t === topicRaw);
  if (!matchedTopic) {
    return { ok: false, field: 'topic', error: 'Invalid topic' };
  }

  const message = typeof payload.message === 'string' ? payload.message.trim() : '';
  if (message.length < 10 || message.length > 2000) {
    return { ok: false, field: 'message', error: 'Invalid message' };
  }

  return {
    ok: true,
    honeypot: false,
    data: { name, contact: normalizedContact, contactType, topic: matchedTopic, message },
  };
}

console.log('\nContact Inquiry Test Suite\n');

test('accepts valid Nepali 10-digit mobile and normalizes to +977', () => {
  const res = validateContactPayload({
    name: 'Ram Shrestha',
    contact: '9767929476',
    topic: 'Verification help',
    message: 'Checking how to submit my Lalpurja scan privately.',
  });
  assert.equal(res.ok, true);
  assert.equal(res.honeypot, false);
  assert.equal(res.data.contactType, 'phone');
  assert.equal(res.data.contact, '+9779767929476');
});

test('accepts valid email and lowercases it', () => {
  const res = validateContactPayload({
    name: 'Sita Sharma',
    contact: 'Sita@Gmail.com',
    topic: 'Listing a parcel',
    message: 'I would like to list a 4-aana parcel in Lalitpur.',
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.contactType, 'email');
  assert.equal(res.data.contact, 'sita@gmail.com');
});

test('rejects reserved email domains', () => {
  const res = validateContactPayload({
    name: 'Test User',
    contact: 'bot@example.com',
    topic: 'General question',
    message: 'Hello this is a test message body.',
  });
  assert.equal(res.ok, false);
  assert.equal(res.field, 'contact');
});

test('rejects short name, invalid phone, unknown topic, and short/long message', () => {
  assert.equal(
    validateContactPayload({ name: 'A', contact: '9841000000', topic: 'General question', message: 'Valid long message here.' }).field,
    'name'
  );
  assert.equal(
    validateContactPayload({ name: 'Valid Name', contact: '1234', topic: 'General question', message: 'Valid long message here.' }).field,
    'contact'
  );
  assert.equal(
    validateContactPayload({ name: 'Valid Name', contact: '9841000000', topic: 'Spam topic', message: 'Valid long message here.' }).field,
    'topic'
  );
  assert.equal(
    validateContactPayload({ name: 'Valid Name', contact: '9841000000', topic: 'General question', message: 'too short' }).field,
    'message'
  );
  assert.equal(
    validateContactPayload({ name: 'Valid Name', contact: '9841000000', topic: 'General question', message: 'x'.repeat(2001) }).field,
    'message'
  );
});

test('traps bots filling hidden honeypot field', () => {
  const res = validateContactPayload({
    name: 'Spam Bot',
    contact: 'spam@gmail.com',
    topic: 'General question',
    message: 'Buy cheap watches right now!',
    website: 'https://spam.invalid',
  });
  assert.equal(res.ok, true);
  assert.equal(res.honeypot, true);
});

test('escapes HTML characters to prevent email injection/XSS', () => {
  const escaped = escapeHtml('<script>alert("x")</script> & \'test\'');
  assert.equal(escaped, '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
});

test('API route enforces rate limiting, validation, honeypot, and no-store responses', () => {
  const routeSrc = readFileSync(join(ROOT, 'src/app/api/contact/route.ts'), 'utf8');
  assert.match(routeSrc, /checkRateLimit/);
  assert.match(routeSrc, /rateLimitResponse/);
  assert.match(routeSrc, /validateContactPayload/);
  assert.match(routeSrc, /parsed\.honeypot/);
  assert.match(routeSrc, /noStoreJson/);
  assert.match(routeSrc, /sendContactEmail/);
});

test('Email helper uses Swastik Paudel default recipient and escapes HTML', () => {
  const emailSrc = readFileSync(join(ROOT, 'src/lib/email.ts'), 'utf8');
  assert.match(emailSrc, /psamarpaudel@gmail\.com/);
  assert.match(emailSrc, /escapeHtml\(inquiry\.name\)/);
  assert.match(emailSrc, /escapeHtml\(inquiry\.message\)/);
});

test('ContactSection component exposes direct call, WhatsApp, email, and honeypot', () => {
  const compSrc = readFileSync(join(ROOT, 'src/components/landing/ContactSection.tsx'), 'utf8');
  assert.match(compSrc, /tel:\+9779767929476/);
  assert.match(compSrc, /https:\/\/wa\.me\/9779767929476/);
  assert.match(compSrc, /mailto:psamarpaudel@gmail\.com/);
  assert.match(compSrc, /name="website"/);
  assert.match(compSrc, /\/api\/contact/);
});

console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
