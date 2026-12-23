import { randomUUID } from 'node:crypto';
import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { PlantationStatus, Prisma, Role } from '@prisma/client';
import { clearPlatformCaches } from '@/lib/redis';
import { evaluatePlantationScamRisk } from '@/lib/antiScam';
import { validateBoundary, isInsideNepal } from '@/lib/geoArea';
import { measureAndStoreNdvi } from '@/lib/ndviMeasure';
import { parseLandVerificationInput, validateLandDocumentKeys } from '@/lib/landVerification';

export async function GET(request: Request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const farmerIdParam = searchParams.get('farmerId');
    const isAdmin = user.role === Role.ADMIN;
    const isBusiness = user.role === Role.BUSINESS || user.role === Role.COMPANY;
    const isFarmer = user.role === Role.FARMER || user.role === Role.USER;

    if (!isAdmin && !isBusiness && !isFarmer) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }
    if (!isAdmin && farmerIdParam && farmerIdParam !== user.id) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const whereClause: Prisma.PlantationWhereInput = {};
    if (isAdmin && statusParam && ['PENDING', 'VERIFIED', 'REJECTED'].includes(statusParam.toUpperCase())) {
      whereClause.status = statusParam.toUpperCase() as PlantationStatus;
    }
    if (isAdmin && farmerIdParam) whereClause.farmerId = farmerIdParam;
    if (isBusiness) whereClause.status = PlantationStatus.VERIFIED;
    if (isFarmer) whereClause.farmerId = user.id;

    const plantations = await prisma.plantation.findMany({
      where: whereClause,
      include: {
        farmer: {
          select: { id: true, name: true, companyName: true, ...(isAdmin ? { email: true } : {}) },
        },
        ndviObservations: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            meanNdvi: true,
            cloudCoverPct: true,
            sceneDate: true,
            satellite: true,
            createdAt: true,
          },
        },
        landVerification: {
          select: {
            district: true,
            municipality: true,
            wardNo: true,
            kittaNo: true,
            sheetNo: true,
            malpotVerified: true,
            noEncumbranceConfirmed: true,
            napiMapVerified: true,
            taxCleared: true,
            status: true,
            verifiedAt: true,
            rejectionReason: true,
            lalpurjaFileKey: true,
            citizenshipFileKey: true,
            naksaFileKey: true,
            taxReceiptFileKey: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const safePlantations = plantations.map(({ documentUrl, landVerification, ...plantation }) => ({
      ...plantation,
      // Parcel identifiers stay with the plot owner and admins only; buyers
      // see just the verification outcome for verified listings.
      landVerification: landVerification
        ? {
            ...(isBusiness
              ? {}
              : {
                  district: landVerification.district,
                  municipality: landVerification.municipality,
                  wardNo: landVerification.wardNo,
                  kittaNo: landVerification.kittaNo,
                  sheetNo: landVerification.sheetNo,
                  malpotVerified: landVerification.malpotVerified,
                  noEncumbranceConfirmed: landVerification.noEncumbranceConfirmed,
                  napiMapVerified: landVerification.napiMapVerified,
                  taxCleared: landVerification.taxCleared,
                  rejectionReason: landVerification.rejectionReason,
                }),
            status: landVerification.status,
            verifiedAt: landVerification.verifiedAt,
            documents: {
              lalpurja: Boolean(landVerification.lalpurjaFileKey),
              citizenship: Boolean(landVerification.citizenshipFileKey),
              naksa: Boolean(landVerification.naksaFileKey),
              taxReceipt: Boolean(landVerification.taxReceiptFileKey),
            },
          }
        : null,
    }));
    return NextResponse.json(
      { plantations: safePlantations },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Failed to fetch plantations:', error);
    return NextResponse.json({ error: 'Failed to fetch plantations.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in or register an account first.' }, { status: 401 });
    }
    if (user.role !== Role.FARMER && user.role !== Role.USER) {
      return NextResponse.json({ error: 'Only landowners can register a plantation.' }, { status: 403 });
    }

    const body = await request.json();
    const {
      title,
      description,
      locationName,
      latitude,
      longitude,
      areaHectares,
      treeSpecies,
      treeCount,
      boundaryGeoJson,
    } = body;
    const landDetails = parseLandVerificationInput(body.landVerification, user.id);

    if (!title || !locationName || latitude === undefined || longitude === undefined || !areaHectares || !treeSpecies) {
      return NextResponse.json({ error: 'Missing required plantation details (title, location, coordinates, area, species).' }, { status: 400 });
    }

    if (!landDetails) {
      return NextResponse.json(
        { error: 'Complete the required land registry, citizenship, and document fields.' },
        { status: 422 }
      );
    }

    if (!boundaryGeoJson) {
      return NextResponse.json(
        { error: 'Plot boundary required: draw the plantation polygon on the map before submitting.' },
        { status: 422 }
      );
    }

    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    const claimedArea = Number(areaHectares);
    if (
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      !Number.isFinite(claimedArea) ||
      claimedArea <= 0
    ) {
      return NextResponse.json({ error: 'Provide valid coordinates and a positive plot area.' }, { status: 400 });
    }
    const cleanLandParcelId =
      `${landDetails.district}/${landDetails.municipality}/W${landDetails.wardNo}/${landDetails.kittaNo}`;

    if (!isInsideNepal(latNum, lngNum)) {
      return NextResponse.json(
        { error: 'GPS point must be inside Nepal. This platform is Nepal-first.' },
        { status: 422 }
      );
    }

    const boundary = validateBoundary(boundaryGeoJson, claimedArea);
    if (!boundary.ok || !boundary.polygon || boundary.measuredAreaHectares == null) {
      return NextResponse.json({ error: boundary.error || 'Invalid plot boundary.' }, { status: 422 });
    }

    const existingClaim = await prisma.plantation.findFirst({
      where: { landParcelId: cleanLandParcelId },
    });
    const existingParcel = await prisma.landVerification.findFirst({
      where: {
        district: landDetails.district,
        municipality: landDetails.municipality,
        wardNo: landDetails.wardNo,
        kittaNo: landDetails.kittaNo,
      },
      select: { id: true },
    });

    if (existingClaim || existingParcel) {
      return NextResponse.json(
        {
          error: 'This registered land parcel has already been submitted and cannot be claimed twice.',
        },
        { status: 409 }
      );
    }

    let lalpurjaSha256: string;
    try {
      lalpurjaSha256 = await validateLandDocumentKeys(user.id, landDetails.keys);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Uploaded verification documents could not be validated.' },
        { status: 422 }
      );
    }

    const measuredArea = boundary.measuredAreaHectares;
    const parsedTreeCount = treeCount ? parseInt(treeCount, 10) : Math.round(measuredArea * 400);
    if (!Number.isInteger(parsedTreeCount) || parsedTreeCount < 0) {
      return NextResponse.json({ error: 'Tree count must be a non-negative whole number.' }, { status: 400 });
    }

    const scamAudit = await evaluatePlantationScamRisk({
      latitude: latNum,
      longitude: lngNum,
      areaHectares: measuredArea,
      treeCount: parsedTreeCount,
      title: String(title).trim(),
      locationName: String(locationName).trim(),
    });

    if (scamAudit.scamRiskScore >= 70) {
      return NextResponse.json(
        {
          error: `Plot registration rejected by Anti-Scam Engine (${scamAudit.scamRiskScore}% Fraud Risk). Reasons: ${scamAudit.flags.join(' ')}`,
          scamAudit,
        },
        { status: 422 }
      );
    }

    const plantation = await prisma.$transaction(async (tx) => {
      const created = await tx.plantation.create({
        data: {
          farmerId: user.id,
          title: String(title).trim(),
          description: description
            ? String(description).trim()
            : 'Reforestation plot registered for Sentinel-2 NDVI verification (Nepal voluntary marketplace).',
          locationName: String(locationName).trim(),
          latitude: latNum,
          longitude: lngNum,
          areaHectares: claimedArea,
          measuredAreaHectares: measuredArea,
          treeSpecies: String(treeSpecies).trim(),
          treeCount: parsedTreeCount,
          landParcelId: cleanLandParcelId,
          status: PlantationStatus.PENDING,
          documentUrl: null,
          boundaryGeoJson: JSON.stringify(boundary.polygon),
          isOwnershipVerified: false,
        },
      });

      await tx.landVerification.create({
        data: {
          id: randomUUID(),
          plantationId: created.id,
          transactionId: null,
          district: landDetails.district,
          municipality: landDetails.municipality,
          wardNo: landDetails.wardNo,
          kittaNo: landDetails.kittaNo,
          sheetNo: landDetails.sheetNo,
          ownerCitizenshipNo: landDetails.ownerCitizenshipNo,
          lalpurjaFileKey: landDetails.keys.lalpurja,
          lalpurjaSha256,
          citizenshipFileKey: landDetails.keys.citizenship,
          naksaFileKey: landDetails.keys.naksa,
          taxReceiptFileKey: landDetails.keys.taxReceipt,
        },
      });
      return created;
    });

    let ndviResult = null;
    let ndviError: string | null = null;
    try {
      ndviResult = await measureAndStoreNdvi(plantation.id);
    } catch (err: any) {
      ndviError = err?.message || 'Initial NDVI measurement failed; admin can re-measure.';
    }

    await clearPlatformCaches();

    const refreshed = await prisma.plantation.findUnique({
      where: { id: plantation.id },
      include: {
        ndviObservations: { orderBy: { createdAt: 'desc' }, take: 1 },
        landVerification: {
          select: {
            district: true,
            municipality: true,
            wardNo: true,
            kittaNo: true,
            status: true,
            malpotVerified: true,
            noEncumbranceConfirmed: true,
            napiMapVerified: true,
            taxCleared: true,
          },
        },
      },
    });

    outcome = 'success';
    return NextResponse.json({
      message: `Plantation plot registered. Boundary ${measuredArea} ha measured. Land documents are pending admin review.`,
      plantation: refreshed,
      scamAudit,
      ndvi: ndviResult,
      ndviError,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: 'This registered land parcel has already been submitted and cannot be claimed twice.' },
        { status: 409 }
      );
    }
    console.error('Failed to register plantation plot:', error);
    return NextResponse.json({ error: 'Failed to register plantation plot.' }, { status: 500 });
  } finally {
    metric('land_verification.submissions', 1, { outcome });
    metric('land_verification.submission_duration_ms', performance.now() - startedAt);
  }
}
