import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { ListingStatus, VerificationStatus, Role } from '@prisma/client';
import { clearPlatformCaches } from '@/lib/redis';

// DB-backed route Ã¢â‚¬â€ run beside the Supabase DB (ap-northeast-2 / Seoul).
export const preferredRegion = 'icn1';

/**
 * Admin publish/reject for a parcel listing.
 * APPROVE requires the land verification to be fully approved first
 * (status VERIFIED + all four checks + all four documents), then the
 * listing goes LIVE. REJECT closes it with a reason.
 */
export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);
    if (!user || user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 });
    }

    const body = await request.json();
    const { listingId, action, rejectionReason } = body;
    if (!listingId || !action || !['APPROVE', 'REJECT'].includes(String(action).toUpperCase())) {
      return NextResponse.json({ error: 'Listing ID and valid action (APPROVE/REJECT) are required.' }, { status: 400 });
    }

    const listing = await prisma.parcelListing.findUnique({ where: { id: listingId } });
    if (!listing) {
      return NextResponse.json({ error: 'Listing plot not found.' }, { status: 404 });
    }
    if (listing.status !== VerificationStatus.PENDING) {
      return NextResponse.json({ error: 'Only pending listings can be reviewed.' }, { status: 409 });
    }

    if (String(action).toUpperCase() === 'REJECT') {
      const reason = typeof rejectionReason === 'string' ? rejectionReason.trim().slice(0, 1000) : '';
      if (!reason) {
        return NextResponse.json(
          { error: 'A clear rejection reason is required so the owner knows what to fix.' },
          { status: 400 }
        );
      }
      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.parcelListing.updateMany({
          where: { id: listingId, status: VerificationStatus.PENDING },
          data: { status: VerificationStatus.REJECTED, listingStatus: ListingStatus.WITHDRAWN, rejectionReason: reason },
        });
        if (result.count !== 1) throw new Error('LISTING_ALREADY_REVIEWED');
        await tx.landVerification.updateMany({
          where: { listingId },
          data: { status: 'REJECTED', rejectionReason: reason, verifiedByUserId: user.id, verifiedAt: new Date() },
        });
        return tx.parcelListing.findUnique({ where: { id: listingId } });
      });

      await clearPlatformCaches();
      outcome = 'success';
      return NextResponse.json({ message: 'Listing rejected.', listing: updated }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // APPROVE Ã¢â‚¬â€ publishing precondition: completed land verification
    const landVerification = await prisma.landVerification.findUnique({
      where: { listingId },
      select: {
        status: true, malpotVerified: true, noEncumbranceConfirmed: true,
        napiMapVerified: true, taxCleared: true,
        lalpurjaFileKey: true, citizenshipFileKey: true, naksaFileKey: true, taxReceiptFileKey: true,
      },
    });
    if (
      !landVerification ||
      landVerification.status !== 'VERIFIED' ||
      !landVerification.malpotVerified ||
      !landVerification.noEncumbranceConfirmed ||
      !landVerification.napiMapVerified ||
      !landVerification.taxCleared ||
      !landVerification.lalpurjaFileKey ||
      !landVerification.citizenshipFileKey ||
      !landVerification.naksaFileKey ||
      !landVerification.taxReceiptFileKey
    ) {
      return NextResponse.json(
        { error: 'Land verification must be completed and approved before a listing can go live.' },
        { status: 422 }
      );
    }

    const updatedListing = await prisma.$transaction(async (tx) => {
      const updated = await tx.parcelListing.updateMany({
        where: { id: listingId, status: VerificationStatus.PENDING },
        data: {
          status: VerificationStatus.VERIFIED,
          listingStatus: ListingStatus.LIVE,
          rejectionReason: null,
        },
      });
      if (updated.count !== 1) throw new Error('LISTING_ALREADY_REVIEWED');
      return tx.parcelListing.findUnique({
        where: { id: listingId },
        include: {
          landVerification: {
            select: { district: true, municipality: true, wardNo: true, kittaNo: true, status: true, verifiedAt: true },
          },
        },
      });
    });

    await clearPlatformCaches();
    outcome = 'success';
    return NextResponse.json(
      { message: 'Listing verified and published live.', listing: updatedListing },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'LISTING_ALREADY_REVIEWED') {
      return NextResponse.json({ error: 'This listing has already been reviewed.' }, { status: 409 });
    }
    console.error('Listing verification failed:', error);
    return NextResponse.json({ error: 'Verification failed.' }, { status: 500 });
  } finally {
    metric('land_verification.listing_approvals', 1, { outcome });
    metric('land_verification.listing_approval_duration_ms', performance.now() - startedAt);
  }
}
