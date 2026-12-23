import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { ListingStatus, PlantationStatus, Role } from '@prisma/client';
import { clearPlatformCaches } from '@/lib/redis';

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
    const { plantationId, action, rejectionReason } = body;
    if (!plantationId || !action || !['APPROVE', 'REJECT'].includes(String(action).toUpperCase())) {
      return NextResponse.json({ error: 'Plantation ID and valid action (APPROVE/REJECT) are required.' }, { status: 400 });
    }

    const plantation = await prisma.plantation.findUnique({ where: { id: plantationId } });
    if (!plantation) {
      return NextResponse.json({ error: 'Plantation plot not found.' }, { status: 404 });
    }
    if (plantation.status !== PlantationStatus.PENDING) {
      return NextResponse.json({ error: 'Only pending listings can be reviewed.' }, { status: 409 });
    }

    if (String(action).toUpperCase() === 'REJECT') {
      const reason = rejectionReason
        ? String(rejectionReason).trim().slice(0, 1000)
        : 'Documents incomplete or parcel not verified.';
      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.plantation.updateMany({
          where: { id: plantationId, status: PlantationStatus.PENDING },
          data: { status: PlantationStatus.REJECTED, listingStatus: ListingStatus.WITHDRAWN, rejectionReason: reason },
        });
        if (result.count !== 1) throw new Error('PLANTATION_ALREADY_REVIEWED');
        await tx.landVerification.updateMany({
          where: { plantationId },
          data: { status: 'REJECTED', rejectionReason: reason, verifiedByUserId: null, verifiedAt: null },
        });
        return tx.plantation.findUnique({ where: { id: plantationId } });
      });

      await clearPlatformCaches();
      outcome = 'success';
      return NextResponse.json({ message: 'Listing rejected.', plantation: updated }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // APPROVE — publishing precondition: completed land verification
    const landVerification = await prisma.landVerification.findUnique({
      where: { plantationId },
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

    const updatedPlantation = await prisma.$transaction(async (tx) => {
      const updated = await tx.plantation.updateMany({
        where: { id: plantationId, status: PlantationStatus.PENDING },
        data: {
          status: PlantationStatus.VERIFIED,
          listingStatus: ListingStatus.LIVE,
          rejectionReason: null,
        },
      });
      if (updated.count !== 1) throw new Error('PLANTATION_ALREADY_REVIEWED');
      return tx.plantation.findUnique({
        where: { id: plantationId },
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
      { message: 'Listing verified and published live.', plantation: updatedPlantation },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'PLANTATION_ALREADY_REVIEWED') {
      return NextResponse.json({ error: 'This listing has already been reviewed.' }, { status: 409 });
    }
    console.error('Listing verification failed:', error);
    return NextResponse.json({ error: 'Verification failed.' }, { status: 500 });
  } finally {
    metric('land_verification.listing_approvals', 1, { outcome });
    metric('land_verification.listing_approval_duration_ms', performance.now() - startedAt);
  }
}
