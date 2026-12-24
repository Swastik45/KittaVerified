import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import { Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { clearPlatformCaches } from '@/lib/redis';

export const preferredRegion = 'icn1';

type RouteContext = { params: { id: string } };

export async function PATCH(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    if (user.role !== Role.ADMIN) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid review payload.' }, { status: 400 });
    }
    const { status, rejectionReason } = body;
    const checks = [
      body.malpotVerified,
      body.noEncumbranceConfirmed,
      body.napiMapVerified,
      body.taxCleared,
    ];
    if (
      !['PENDING', 'VERIFIED', 'REJECTED'].includes(status) ||
      checks.some((value) => typeof value !== 'boolean')
    ) {
      return NextResponse.json({ error: 'Provide a valid status and all four verification checks.' }, { status: 400 });
    }

    const allChecksPassed = checks.every(Boolean);
    if (status === 'REJECTED' && (typeof rejectionReason !== 'string' || !rejectionReason.trim())) {
      return NextResponse.json({ error: 'A rejection reason is required.' }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const lock = await tx.parcelListing.updateMany({
        where: { id: params.id, status: 'PENDING' },
        data: { updatedAt: new Date() },
      });
      if (lock.count !== 1) throw new Error('LISTING_ALREADY_REVIEWED');

      const verification = await tx.landVerification.findUnique({
        where: { listingId: params.id },
        select: {
          id: true,
          lalpurjaFileKey: true,
          citizenshipFileKey: true,
          naksaFileKey: true,
          taxReceiptFileKey: true,
        },
      });
      if (!verification) throw new Error('LAND_VERIFICATION_NOT_SUBMITTED');

      const allDocumentsPresent = Boolean(
        verification.lalpurjaFileKey &&
          verification.citizenshipFileKey &&
          verification.naksaFileKey &&
          verification.taxReceiptFileKey
      );
      if (status === 'VERIFIED' && (!allChecksPassed || !allDocumentsPresent)) {
        throw new Error('LAND_VERIFICATION_INCOMPLETE');
      }

      const record = await tx.landVerification.update({
        where: { id: verification.id },
        data: {
          malpotVerified: body.malpotVerified,
          noEncumbranceConfirmed: body.noEncumbranceConfirmed,
          napiMapVerified: body.napiMapVerified,
          taxCleared: body.taxCleared,
          status,
          verifiedByUserId: status === 'VERIFIED' ? user.id : null,
          verifiedAt: status === 'VERIFIED' ? new Date() : null,
          rejectionReason: status === 'REJECTED' ? rejectionReason.trim().slice(0, 1000) : null,
        },
        select: { id: true, status: true, verifiedAt: true, rejectionReason: true },
      });
      if (status === 'REJECTED') {
        await tx.parcelListing.update({
          where: { id: params.id },
          data: {
            status: 'REJECTED',
            listingStatus: 'WITHDRAWN',
            rejectionReason: rejectionReason.trim().slice(0, 1000),
          },
        });
      }
      return record;
    });

    await clearPlatformCaches();

    outcome = 'success';
    return NextResponse.json({ message: 'Land verification review saved.', verification: updated }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'LISTING_ALREADY_REVIEWED') {
      return NextResponse.json({ error: 'This listing has already been reviewed.' }, { status: 409 });
    }
    if (error instanceof Error && error.message === 'LAND_VERIFICATION_NOT_SUBMITTED') {
      return NextResponse.json({ error: 'Land verification has not been submitted.' }, { status: 409 });
    }
    if (error instanceof Error && error.message === 'LAND_VERIFICATION_INCOMPLETE') {
      return NextResponse.json(
        { error: 'All four checks and all required documents must be present before verification.' },
        { status: 422 }
      );
    }
    console.error('Admin land verification review failed:', error);
    return NextResponse.json({ error: 'Failed to save land verification review.' }, { status: 500 });
  } finally {
    metric('land_verification.admin_reviews', 1, { outcome });
    metric('land_verification.admin_review_duration_ms', performance.now() - startedAt);
  }
}
