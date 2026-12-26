export const CONTACT_TOPICS = [
  'Verification help',
  'Listing a parcel',
  'Report a listing',
  'Privacy / data request',
  'General question',
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export interface ContactInput {
  name: string;
  contact: string;
  topic: string;
  message: string;
  website?: string;
}

export interface ValidatedContact {
  name: string;
  contact: string;
  contactType: 'email' | 'phone';
  topic: ContactTopic;
  message: string;
}

export type ContactValidationResult =
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; data: ValidatedContact }
  | { ok: false; error: string; field?: 'name' | 'contact' | 'topic' | 'message' };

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

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidContactEmail(raw: string): boolean {
  const email = raw.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  return Boolean(domain && !RESERVED_DOMAINS.has(domain));
}

/**
 * Accepts standard Nepali mobile/landline formats (e.g. 9767929476, +977 9767929476,
 * 01-4123456) and international phone numbers (8-15 digits).
 */
export function normalizePhone(raw: string): string | null {
  const stripped = raw.replace(/[\s\-()]/g, '');
  if (!/^\+?\d{8,15}$/.test(stripped)) return null;
  if (/^(97|98)\d{8}$/.test(stripped)) {
    return `+977${stripped}`;
  }
  return stripped.startsWith('+') ? stripped : `+${stripped}`;
}

export function validateContactPayload(payload: unknown): ContactValidationResult {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }

  const raw = payload as Record<string, unknown>;
  const website = typeof raw.website === 'string' ? raw.website.trim() : '';
  if (website.length > 0) {
    // Bot filled hidden honeypot field — pretend success without sending email
    return { ok: true, honeypot: true };
  }

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (name.length < 2 || name.length > 100) {
    return {
      ok: false,
      field: 'name',
      error: 'Please enter your name (2–100 characters).',
    };
  }

  const contactRaw = typeof raw.contact === 'string' ? raw.contact.trim() : '';
  let contactType: 'email' | 'phone' | null = null;
  let normalizedContact = contactRaw;

  if (contactRaw.includes('@')) {
    if (!isValidContactEmail(contactRaw)) {
      return {
        ok: false,
        field: 'contact',
        error: 'Please enter a valid email address or phone number.',
      };
    }
    contactType = 'email';
    normalizedContact = contactRaw.toLowerCase();
  } else {
    const phone = normalizePhone(contactRaw);
    if (!phone) {
      return {
        ok: false,
        field: 'contact',
        error: 'Please enter a valid email address or Nepali phone number.',
      };
    }
    contactType = 'phone';
    normalizedContact = phone;
  }

  const topicRaw = typeof raw.topic === 'string' ? raw.topic.trim() : '';
  const matchedTopic = CONTACT_TOPICS.find((t) => t === topicRaw);
  if (!matchedTopic) {
    return {
      ok: false,
      field: 'topic',
      error: 'Please select a valid inquiry topic.',
    };
  }

  const message = typeof raw.message === 'string' ? raw.message.trim() : '';
  if (message.length < 10 || message.length > 2000) {
    return {
      ok: false,
      field: 'message',
      error: 'Please enter a message between 10 and 2,000 characters.',
    };
  }

  return {
    ok: true,
    honeypot: false,
    data: {
      name,
      contact: normalizedContact,
      contactType,
      topic: matchedTopic,
      message,
    },
  };
}
