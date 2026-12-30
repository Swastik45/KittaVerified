import { Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { noStoreJson } from '@/lib/http';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { LRUCache } from 'lru-cache';
import { LISTING_PHOTOS_BUCKET } from '@/lib/landVerification';

const SIGNED_URL_TTL_SECONDS = 3600;
const SIGNED_URL_CACHE_TTL_MS = 30 * 60 * 1000;
const globalForSignedUrls = globalThis as unknown as { threadAttachmentUrlCache?: LRUCache<string, string> };
const signedUrlCache =
  globalForSignedUrls.threadAttachmentUrlCache ??
  new LRUCache<string, string>({ max: 5000, ttl: SIGNED_URL_CACHE_TTL_MS });
if (process.env.NODE_ENV !== 'production') globalForSignedUrls.threadAttachmentUrlCache = signedUrlCache;

type RouteContext = { params: { id: string } };

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return noStoreJson({ error: 'Unauthorized.' }, { status: 401 });

    const thread = await prisma.inquiryThread.findUnique({
      where: { id: params.id },
      include: {
        listing: { select: { id: true, title: true, locationName: true, price: true, listingStatus: true } },
        buyer: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true, senderId: true, body: true, attachmentKey: true, createdAt: true,
            sender: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!thread) return noStoreJson({ error: 'Thread not found.' }, { status: 404 });

    const isParticipant = thread.buyerId === user.id || thread.ownerId === user.id;
    if (!isParticipant && user.role !== Role.ADMIN) {
      return noStoreJson({ error: 'Forbidden.' }, { status: 403 });
    }

    const missingKeys = Array.from(
      new Set(
        thread.messages
          .map((m) => m.attachmentKey)
          .filter((k): k is string => typeof k === 'string' && k.length > 0 && !signedUrlCache.has(k))
      )
    );
    if (missingKeys.length > 0) {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase.storage
        .from(LISTING_PHOTOS_BUCKET)
        .createSignedUrls(missingKeys, SIGNED_URL_TTL_SECONDS);
      if (Array.isArray(data)) {
        for (const item of data) {
          if (item?.path && item?.signedUrl) {
            signedUrlCache.set(item.path, item.signedUrl);
          }
        }
      }
    }
    const messages = thread.messages.map((message) => ({
      ...message,
      attachmentUrl: message.attachmentKey ? (signedUrlCache.get(message.attachmentKey) ?? null) : null,
    }));

    const { messages: _raw, ...rest } = thread;
    return noStoreJson({ thread: { ...rest, messages } });
  } catch (error) {
    console.error('Failed to load thread:', error);
    return noStoreJson({ error: 'Failed to load inquiry.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return noStoreJson({ error: 'Unauthorized.' }, { status: 401 });
    if (request.method === 'POST') {
      const rl = await checkRateLimit(request, { name: 'threads:message', limit: 30, windowMs: 10 * 60 * 1000, keySuffix: user.id });
      if (!rl.allowed) return rateLimitResponse(rl, 'Too many messages sent. Please slow down.');
    }

    const thread = await prisma.inquiryThread.findUnique({
      where: { id: params.id },
      select: { id: true, buyerId: true, ownerId: true },
    });
    if (!thread) return noStoreJson({ error: 'Thread not found.' }, { status: 404 });
    if (thread.buyerId !== user.id && thread.ownerId !== user.id) {
      return noStoreJson({ error: 'Only thread participants can send messages.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const text = typeof body?.body === 'string' ? body.body.trim().slice(0, 4000) : '';
    const attachmentKey = typeof body?.attachmentKey === 'string' ? body.attachmentKey : null;

    if (!text && !attachmentKey) {
      return noStoreJson({ error: 'Message needs text or a photo.' }, { status: 400 });
    }
    if (attachmentKey && !new RegExp(`^${user.id}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(attachmentKey)) {
      return noStoreJson({ error: 'Invalid photo attachment.' }, { status: 400 });
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: { threadId: thread.id, senderId: user.id, body: text || null, attachmentKey },
        select: { id: true, senderId: true, body: true, attachmentKey: true, createdAt: true },
      });
      await tx.inquiryThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });
      return created;
    });

    return noStoreJson({ message });
  } catch (error) {
    console.error('Failed to send message:', error);
    return noStoreJson({ error: 'Failed to send message.' }, { status: 500 });
  }
}
