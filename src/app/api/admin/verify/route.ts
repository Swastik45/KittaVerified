import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { PlantationStatus, Role } from '@prisma/client';
import { estimateCredits } from '@/lib/geoArea';
import {
  getLatestNdviObservation,
  measureAndStoreNdvi,
  MIN_NDVI_FOR_ISSUE,
  MAX_CLOUD_FOR_ISSUE,
} from '@/lib/ndviMeasure';
import { clearPlatformCaches } from '@/lib/redis';

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);

    if (!user || user.role !== Role.ADMIN) {
      return NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 });
    }

    const body = await request.json();
    const { plantationId, action, rejectionReason, forceRemeasure } = body;

    if (!plantationId || !action || !['APPROVE', 'REJECT'].includes(action.toUpperCase())) {
      return NextResponse.json({ error: 'Plantation ID and valid action (APPROVE/REJECT) are required.' }, { status: 400 });
    }

    const plantation = await prisma.plantation.findUnique({
      where: { id: plantationId },
      include: { farmer: true },
    });

    if (!plantation) {
      return NextResponse.json({ error: 'Plantation plot not found.' }, { status: 404 });
    }
    if (plantation.status !== PlantationStatus.PENDING) {
      return NextResponse.json({ error: 'Only pending plantations can be reviewed.' }, { status: 409 });
    }

    if (action.toUpperCase() === 'REJECT') {
      const reason = rejectionReason
        ? String(rejectionReason).trim().slice(0, 1000)
        : 'Insufficient vegetation health, ownership proof, or coordinate validity.';
      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.plantation.updateMany({
          where: { id: plantationId, status: PlantationStatus.PENDING },
          data: { status: PlantationStatus.REJECTED, rejectionReason: reason },
        });
        if (result.count !== 1) throw new Error('PLANTATION_ALREADY_REVIEWED');

        await tx.landVerification.updateMany({
          where: { plantationId },
          data: { status: 'REJECTED', rejectionReason: reason, verifiedByUserId: null, verifiedAt: null },
        });
        return tx.plantation.findUnique({ where: { id: plantationId } });
      });

      await clearPlatformCaches();
      const { documentUrl, ...safePlantation } = updated || {};
      outcome = 'success';

      return NextResponse.json({
        message: 'Plantation submission rejected.',
        plantation: safePlantation,
      }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // APPROVE — measured NDVI only (no client-supplied score, no random)
    if (!plantation.boundaryGeoJson) {
      return NextResponse.json(
        { error: 'Cannot approve: plantation has no GPS boundary polygon.' },
        { status: 422 }
      );
    }

    const landVerification = await prisma.landVerification.findUnique({
      where: { plantationId },
      select: {
        id: true,
        status: true,
        malpotVerified: true,
        noEncumbranceConfirmed: true,
        napiMapVerified: true,
        taxCleared: true,
        lalpurjaFileKey: true,
        citizenshipFileKey: true,
        naksaFileKey: true,
        taxReceiptFileKey: true,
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
        { error: 'Land verification must be completed and approved before credits can be issued.' },
        { status: 422 }
      );
    }

    let latest = await getLatestNdviObservation(plantationId);

    if (forceRemeasure || !latest) {
      try {
        await measureAndStoreNdvi(plantationId);
        latest = await getLatestNdviObservation(plantationId);
      } catch (err: any) {
        return NextResponse.json(
          { error: err?.message || 'Failed to measure NDVI before approval.' },
          { status: 502 }
        );
      }
    }

    if (!latest) {
      return NextResponse.json(
        { error: 'No Sentinel-2 NDVI observation available. Use Re-measure, then approve.' },
        { status: 422 }
      );
    }

    if (latest.meanNdvi < MIN_NDVI_FOR_ISSUE) {
      return NextResponse.json(
        {
          error: `Cannot issue credits: mean NDVI ${latest.meanNdvi} is below ${MIN_NDVI_FOR_ISSUE}. Reject or re-measure when vegetation is healthier.`,
          observation: latest,
        },
        { status: 422 }
      );
    }

    if (latest.cloudCoverPct != null && latest.cloudCoverPct > MAX_CLOUD_FOR_ISSUE) {
      return NextResponse.json(
        {
          error: `Cannot issue credits: cloud/no-data ~${latest.cloudCoverPct}% exceeds ${MAX_CLOUD_FOR_ISSUE}%. Re-measure on a clearer window.`,
          observation: latest,
        },
        { status: 422 }
      );
    }

    const areaForCredits = plantation.measuredAreaHectares ?? plantation.areaHectares;
    const calculatedNdvi = latest.meanNdvi;
    const creditsIssued = estimateCredits(areaForCredits, calculatedNdvi, plantation.treeSpecies);

    const updatedPlantation = await prisma.$transaction(async (tx) => {
      const updated = await tx.plantation.updateMany({
        where: { id: plantationId, status: PlantationStatus.PENDING },
        data: {
          status: PlantationStatus.VERIFIED,
          ndviScore: calculatedNdvi,
          totalCreditsIssued: creditsIssued,
          creditsRemaining: creditsIssued,
          isOwnershipVerified: true,
          rejectionReason: null,
        },
      });
      if (updated.count !== 1) throw new Error('PLANTATION_ALREADY_REVIEWED');

      const currentVerification = await tx.landVerification.findUnique({
        where: { plantationId },
        select: { id: true, status: true, malpotVerified: true, noEncumbranceConfirmed: true, napiMapVerified: true, taxCleared: true },
      });
      if (
        !currentVerification ||
        currentVerification.status !== 'VERIFIED' ||
        !currentVerification.malpotVerified ||
        !currentVerification.noEncumbranceConfirmed ||
        !currentVerification.napiMapVerified ||
        !currentVerification.taxCleared
      ) {
        throw new Error('LAND_VERIFICATION_NOT_APPROVED');
      }

      await tx.user.update({
        where: { id: plantation.farmerId },
        data: {
          carbonCredits: { increment: creditsIssued },
        },
      });
      const transaction = await tx.carbonTransaction.create({
        data: {
          userId: plantation.farmerId,
          plantationId,
          amount: creditsIssued,
          credits: creditsIssued,
          totalPrice: creditsIssued * 18.5,
          type: 'TRANSFER',
          transactionType: 'ISSUANCE',
          description: `Voluntary credits from Sentinel-2 NDVI ${calculatedNdvi} (scene ${latest.sceneDate.toISOString().slice(0, 10)}) over ${areaForCredits} ha`,
          certificateUrl: `/api/certificates/${plantationId}`,
        },
      });
      await tx.landVerification.update({
        where: { id: currentVerification.id },
        data: { transactionId: transaction.id },
      });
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
    const { documentUrl, ...safePlantation } = updatedPlantation || {};
    outcome = 'success';

    return NextResponse.json({
      message: 'Plantation verified. Credits issued from measured Sentinel-2 NDVI (voluntary marketplace estimate).',
      plantation: safePlantation,
      observation: latest,
      creditsIssued,
      formula: `credits = ${areaForCredits} ha × NDVI ${calculatedNdvi} × speciesMultiplier × 12.5`,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof Error && error.message === 'PLANTATION_ALREADY_REVIEWED') {
      return NextResponse.json({ error: 'This plantation has already been reviewed.' }, { status: 409 });
    }
    if (error instanceof Error && error.message === 'LAND_VERIFICATION_NOT_APPROVED') {
      return NextResponse.json({ error: 'Land verification must be approved before credit issuance.' }, { status: 422 });
    }
    console.error('Plantation verification failed:', error);
    return NextResponse.json({ error: 'Verification failed.' }, { status: 500 });
  } finally {
    metric('land_verification.plantation_approvals', 1, { outcome });
    metric('land_verification.plantation_approval_duration_ms', performance.now() - startedAt);
  }
}
