import { NextResponse } from 'next/server';
import { Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { LISTING_PHOTOS_BUCKET } from '@/lib/landVerification';

type RouteContext = { params: { id: string } };

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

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
    if (!thread) return NextResponse.json({ error: 'Thread not found.' }, { status: 404 });

    const isParticipant = thread.buyerId === user.id || thread.ownerId === user.id;
    if (!isParticipant && user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const supabase = getSupabaseAdmin();
    const messages = await Promise.all(
      thread.messages.map(async (message) => {
        let attachmentUrl: string | null = null;
        if (message.attachmentKey) {
          const { data } = await supabase.storage
            .from(LISTING_PHOTOS_BUCKET)
            .createSignedUrl(message.attachmentKey, 3600);
          attachmentUrl = data?.signedUrl ?? null;
        }
        return { ...message, attachmentUrl };
      })
    );

    const { messages: _raw, ...rest } = thread;
    return NextResponse.json({ thread: { ...rest, messages } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load thread:', error);
    return NextResponse.json({ error: 'Failed to load inquiry.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

    const thread = await prisma.inquiryThread.findUnique({
      where: { id: params.id },
      select: { id: true, buyerId: true, ownerId: true },
    });
    if (!thread) return NextResponse.json({ error: 'Thread not found.' }, { status: 404 });
    if (thread.buyerId !== user.id && thread.ownerId !== user.id) {
      return NextResponse.json({ error: 'Only thread participants can send messages.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const text = typeof body?.body === 'string' ? body.body.trim().slice(0, 4000) : '';
    const attachmentKey = typeof body?.attachmentKey === 'string' ? body.attachmentKey : null;

    if (!text && !attachmentKey) {
      return NextResponse.json({ error: 'Message needs text or a photo.' }, { status: 400 });
    }
    if (attachmentKey && !new RegExp(`^${user.id}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(attachmentKey)) {
      return NextResponse.json({ error: 'Invalid photo attachment.' }, { status: 400 });
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: { threadId: thread.id, senderId: user.id, body: text || null, attachmentKey },
        select: { id: true, senderId: true, body: true, attachmentKey: true, createdAt: true },
      });
      await tx.inquiryThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });
      return created;
    });

    return NextResponse.json({ message }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to send message:', error);
    return NextResponse.json({ error: 'Failed to send message.' }, { status: 500 });
  }
}
