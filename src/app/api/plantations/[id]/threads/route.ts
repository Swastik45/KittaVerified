import { NextResponse } from 'next/server';
import { ListingStatus, Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';

type RouteContext = { params: { id: string } };

export const preferredRegion = 'icn1';

/** Create (or fetch existing) inquiry thread for a LIVE listing. Buyer-initiated only. */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    if (user.role !== Role.BUYER && user.role !== Role.COMPANY && user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Only buyers can start an inquiry.' }, { status: 403 });
    }

    const plantation = await prisma.plantation.findUnique({
      where: { id: params.id },
      select: { id: true, farmerId: true, listingStatus: true },
    });
    if (!plantation) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
    if (plantation.listingStatus !== ListingStatus.LIVE) {
      return NextResponse.json({ error: 'This parcel is not open for inquiries.' }, { status: 409 });
    }
    if (plantation.farmerId === user.id) {
      return NextResponse.json({ error: 'You cannot inquire on your own parcel.' }, { status: 400 });
    }

    const existing = await prisma.inquiryThread.findUnique({
      where: { plantationId_buyerId: { plantationId: plantation.id, buyerId: user.id } },
    });
    if (existing) {
      return NextResponse.json({ threadId: existing.id, existing: true }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const thread = await prisma.inquiryThread.create({
      data: { plantationId: plantation.id, buyerId: user.id, ownerId: plantation.farmerId },
      select: { id: true },
    });
    return NextResponse.json({ threadId: thread.id, existing: false }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to create inquiry thread:', error);
    return NextResponse.json({ error: 'Failed to start inquiry.' }, { status: 500 });
  }
}
