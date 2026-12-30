import { metric } from '@vercel/functions';
import { VerificationStatus, Prisma, Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { noStoreJson } from '@/lib/http';
import {
  parseLandVerificationInput,
  validateLandDocumentKeys,
} from '@/lib/landVerification';

type RouteContext = { params: { id: string } };

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return noStoreJson({ error: 'Unauthorized.' }, { status: 401 });

    const listing = await prisma.parcelListing.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        ownerId: true,
        landVerification: {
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
        },
      },
    });
    if (!listing) return noStoreJson({ error: 'Listing not found.' }, { status: 404 });

    const isAdmin = user.role === Role.ADMIN;
    if (!isAdmin && listing.ownerId !== user.id) {
      return noStoreJson({ error: 'Forbidden.' }, { status: 403 });
    }

    const verification = listing.landVerification;

    if (!verification) {
      return noStoreJson({ verification: null });
    }

    const { lalpurjaFileKey, citizenshipFileKey, naksaFileKey, taxReceiptFileKey, ...safeVerification } =
      verification;
    return noStoreJson(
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
      }
    );
  } catch (error) {
    console.error('Failed to load land verification:', error);
    return noStoreJson({ error: 'Failed to load land verification.' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);
    if (!user) return noStoreJson({ error: 'Unauthorized.' }, { status: 401 });
    if (user.role !== Role.OWNER && user.role !== Role.USER) {
      return noStoreJson({ error: 'Only landowners can submit verification details.' }, { status: 403 });
    }

    const listing = await prisma.parcelListing.findUnique({
      where: { id: params.id },
      select: { id: true, ownerId: true, status: true },
    });
    if (!listing) return noStoreJson({ error: 'Listing not found.' }, { status: 404 });
    if (listing.ownerId !== user.id) return noStoreJson({ error: 'Forbidden.' }, { status: 403 });
    if (listing.status !== VerificationStatus.PENDING) {
      return noStoreJson({ error: 'Verification details can only be changed for pending listings.' }, { status: 409 });
    }

    const body = await request.json();
    const details = parseLandVerificationInput(body.landVerification, user.id);
    if (!details) {
      return noStoreJson({ error: 'Complete all required parcel, citizenship, and document fields.' }, { status: 400 });
    }
    let lalpurjaSha256: string;
    try {
      lalpurjaSha256 = await validateLandDocumentKeys(user.id, details.keys);
    } catch (error) {
      return noStoreJson(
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
        listingId: { not: listing.id },
      },
      select: { id: true },
    });
    if (otherParcelClaim) {
      return noStoreJson(
        { error: 'This registered land parcel has already been submitted and cannot be claimed twice.' },
        { status: 409 }
      );
    }

    const verification = await prisma.$transaction(async (tx) => {
      const record = await tx.landVerification.upsert({
      where: { listingId: listing.id },
      create: {
        id: crypto.randomUUID(),
        listingId: listing.id,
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
      await tx.parcelListing.update({
        where: { id: listing.id },
        data: { landParcelId },
      });
      return record;
    });

    outcome = 'success';
    return noStoreJson(
      { message: 'Land verification documents submitted for admin review.', verification: { id: verification.id, status: verification.status } }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return noStoreJson(
        { error: 'This registered land parcel has already been submitted and cannot be claimed twice.' },
        { status: 409 }
      );
    }
    console.error('Failed to submit land verification details:', error);
    return noStoreJson({ error: 'Failed to submit land verification details.' }, { status: 500 });
  } finally {
    metric('land_verification.submissions', 1, { outcome });
    metric('land_verification.submission_duration_ms', performance.now() - startedAt);
  }
}
