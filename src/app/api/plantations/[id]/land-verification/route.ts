import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import { PlantationStatus, Prisma, Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import {
  parseLandVerificationInput,
  validateLandDocumentKeys,
} from '@/lib/landVerification';

type RouteContext = { params: { id: string } };

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

    const plantation = await prisma.plantation.findUnique({
      where: { id: params.id },
      select: { id: true, farmerId: true },
    });
    if (!plantation) return NextResponse.json({ error: 'Plantation not found.' }, { status: 404 });

    const isAdmin = user.role === Role.ADMIN;
    if (!isAdmin && plantation.farmerId !== user.id) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const verification = await prisma.landVerification.findUnique({
      where: { plantationId: plantation.id },
      select: {
        id: true,
        district: true,
        municipality: true,
        wardNo: true,
        kittaNo: true,
        sheetNo: true,
        ownerCitizenshipNo: true,
        malpotVerified: true,
        noEncumbranceConfirmed: true,
        napiMapVerified: true,
        taxCleared: true,
        status: true,
        verifiedAt: true,
        revokedAt: true,
        rejectionReason: true,
        lalpurjaFileKey: true,
        citizenshipFileKey: true,
        naksaFileKey: true,
        taxReceiptFileKey: true,
      },
    });

    if (!verification) {
      return NextResponse.json({ verification: null }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const { lalpurjaFileKey, citizenshipFileKey, naksaFileKey, taxReceiptFileKey, ...safeVerification } =
      verification;
    return NextResponse.json(
      {
        verification: {
          ...safeVerification,
          documents: {
            lalpurja: Boolean(lalpurjaFileKey),
            citizenship: Boolean(citizenshipFileKey),
            naksa: Boolean(naksaFileKey),
            taxReceipt: Boolean(taxReceiptFileKey),
          },
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Failed to load land verification:', error);
    return NextResponse.json({ error: 'Failed to load land verification.' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    if (user.role !== Role.FARMER && user.role !== Role.USER) {
      return NextResponse.json({ error: 'Only landowners can submit verification details.' }, { status: 403 });
    }

    const plantation = await prisma.plantation.findUnique({
      where: { id: params.id },
      select: { id: true, farmerId: true, status: true },
    });
    if (!plantation) return NextResponse.json({ error: 'Plantation not found.' }, { status: 404 });
    if (plantation.farmerId !== user.id) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    if (plantation.status !== PlantationStatus.PENDING) {
      return NextResponse.json({ error: 'Verification details can only be changed for pending plantations.' }, { status: 409 });
    }

    const body = await request.json();
    const details = parseLandVerificationInput(body.landVerification, user.id);
    if (!details) {
      return NextResponse.json({ error: 'Complete all required parcel, citizenship, and document fields.' }, { status: 400 });
    }
    let lalpurjaSha256: string;
    try {
      lalpurjaSha256 = await validateLandDocumentKeys(user.id, details.keys);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Uploaded verification documents could not be validated.' },
        { status: 422 }
      );
    }
    const landParcelId = `${details.district}/${details.municipality}/W${details.wardNo}/${details.kittaNo}`;

    const otherParcelClaim = await prisma.landVerification.findFirst({
      where: {
        district: details.district,
        municipality: details.municipality,
        wardNo: details.wardNo,
        kittaNo: details.kittaNo,
        plantationId: { not: plantation.id },
      },
      select: { id: true },
    });
    if (otherParcelClaim) {
      return NextResponse.json(
        { error: 'This registered land parcel has already been submitted and cannot be claimed twice.' },
        { status: 409 }
      );
    }

    const verification = await prisma.$transaction(async (tx) => {
      const record = await tx.landVerification.upsert({
      where: { plantationId: plantation.id },
      create: {
        id: crypto.randomUUID(),
        plantationId: plantation.id,
        transactionId: null,
        district: details.district,
        municipality: details.municipality,
        wardNo: details.wardNo,
        kittaNo: details.kittaNo,
        sheetNo: details.sheetNo,
        ownerCitizenshipNo: details.ownerCitizenshipNo,
        lalpurjaFileKey: details.keys.lalpurja,
        lalpurjaSha256,
        citizenshipFileKey: details.keys.citizenship,
        naksaFileKey: details.keys.naksa,
        taxReceiptFileKey: details.keys.taxReceipt,
      },
      update: {
        district: details.district,
        municipality: details.municipality,
        wardNo: details.wardNo,
        kittaNo: details.kittaNo,
        sheetNo: details.sheetNo,
        ownerCitizenshipNo: details.ownerCitizenshipNo,
        lalpurjaFileKey: details.keys.lalpurja,
        lalpurjaSha256,
        citizenshipFileKey: details.keys.citizenship,
        naksaFileKey: details.keys.naksa,
        taxReceiptFileKey: details.keys.taxReceipt,
        malpotVerified: false,
        noEncumbranceConfirmed: false,
        napiMapVerified: false,
        taxCleared: false,
        status: 'PENDING',
        verifiedByUserId: null,
        verifiedAt: null,
        revokedAt: null,
        rejectionReason: null,
      },
      });
      await tx.plantation.update({
        where: { id: plantation.id },
        data: { landParcelId, documentUrl: null },
      });
      return record;
    });

    outcome = 'success';
    return NextResponse.json(
      { message: 'Land verification documents submitted for admin review.', verification: { id: verification.id, status: verification.status } },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: 'This registered land parcel has already been submitted and cannot be claimed twice.' },
        { status: 409 }
      );
    }
    console.error('Failed to submit land verification details:', error);
    return NextResponse.json({ error: 'Failed to submit land verification details.' }, { status: 500 });
  } finally {
    metric('land_verification.submissions', 1, { outcome });
    metric('land_verification.submission_duration_ms', performance.now() - startedAt);
  }
}
