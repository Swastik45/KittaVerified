import { NextRequest } from 'next/server';
import { validateContactPayload } from '@/lib/contact';
import { sendContactEmail } from '@/lib/email';
import { noStoreJson } from '@/lib/http';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

export const preferredRegion = 'icn1';

const CONTACT_RATE_LIMIT = {
  name: 'contact:submit',
  limit: 5,
  windowMs: 10 * 60 * 1000, // 5 messages per 10 minutes per IP
};

export async function POST(req: NextRequest) {
  const limit = await checkRateLimit(req, CONTACT_RATE_LIMIT);
  if (!limit.allowed) {
    return rateLimitResponse(
      limit,
      'Too many messages sent. Please wait a few minutes or call +977 9767929476.'
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = validateContactPayload(body);
  if (!parsed.ok) {
    return noStoreJson(
      { error: parsed.error, field: parsed.field },
      { status: 400 }
    );
  }

  if (parsed.honeypot) {
    return noStoreJson({ ok: true, message: 'Message received.' });
  }

  try {
    const result = await sendContactEmail(parsed.data);
    return noStoreJson({
      ok: true,
      devMode: Boolean(result.devMode),
      message: 'Message sent. Swastik Paudel will get back to you shortly.',
    });
  } catch (err) {
    console.error('Contact route error:', err);
    return noStoreJson(
      {
        error:
          'Unable to send your message right now. Please call +977 9767929476 or email psamarpaudel@gmail.com directly.',
      },
      { status: 500 }
    );
  }
}
