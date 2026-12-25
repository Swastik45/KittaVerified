import { NextResponse } from 'next/server';
import { ListingStatus, Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

type RouteContext = { params: { id: string } };

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

/** Create (or fetch existing) inquiry thread for a LIVE listing. Buyer-initiated only. */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    if (user.role !== Role.BUYER && user.role !== Role.COMPANY && user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Only buyers can start an inquiry.' }, { status: 403 });
    }
    const rl = await checkRateLimit(request, { name: 'threads:create', limit: 15, windowMs: 10 * 60 * 1000, keySuffix: user.id });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many inquiries started. Please wait before trying again.');

    const listing = await prisma.parcelListing.findUnique({
      where: { id: params.id },
      select: { id: true, ownerId: true, listingStatus: true },
    });
    if (!listing) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
    if (listing.listingStatus !== ListingStatus.LIVE) {
      return NextResponse.json({ error: 'This parcel is not open for inquiries.' }, { status: 409 });
    }
    if (listing.ownerId === user.id) {
      return NextResponse.json({ error: 'You cannot inquire on your own parcel.' }, { status: 400 });
    }

    const existing = await prisma.inquiryThread.findUnique({
      where: { listingId_buyerId: { listingId: listing.id, buyerId: user.id } },
    });
    if (existing) {
      return NextResponse.json({ threadId: existing.id, existing: true }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const thread = await prisma.inquiryThread.create({
      data: { listingId: listing.id, buyerId: user.id, ownerId: listing.ownerId },
      select: { id: true },
    });
    return NextResponse.json({ threadId: thread.id, existing: false }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to create inquiry thread:', error);
    return NextResponse.json({ error: 'Failed to start inquiry.' }, { status: 500 });
  }
}
