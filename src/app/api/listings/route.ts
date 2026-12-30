import { randomUUID } from 'node:crypto';
import { metric } from '@vercel/functions';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { noStoreJson } from '@/lib/http';
import { ListingStatus, VerificationStatus, Prisma, Role } from '@prisma/client';
import { clearPlatformCaches } from '@/lib/redis';
import { validateBoundary, isInsideNepal, parseBoundaryGeoJson, polygonsOverlap } from '@/lib/geoArea';
import { parseLandVerificationInput, validateLandDocumentKeys } from '@/lib/landVerification';
import { districtsMatch } from '@/lib/district';

function polygonCentroid(polygon: { coordinates: number[][][] }): { lat: number; lng: number } | null {
  const ring = polygon.coordinates?.[0];
  if (!ring || ring.length === 0) return null;
  let lat = 0;
  let lng = 0;
  for (const [x, y] of ring) {
    lng += x;
    lat += y;
  }
  return { lat: lat / ring.length, lng: lng / ring.length };
}

/**
 * Binding check: the drawn plot must actually be in the declared district.
 * Reverse-geocodes the polygon centroid (Nominatim) and compares districts.
 * Returns a mismatch message, or null when acceptable/unverifiable.
 * District names are resolved through the generated OSM district reference
 * list (`src/data/nepal-districts.json`: English, Nepali and aliases for all
 * 77 districts) and compared by canonical id. An unknown Devanagari name skips
 * the hard check instead of falsely rejecting a legitimate plot.
 */
async function districtMismatch(
  polygon: { coordinates: number[][][] },
  declaredDistrict: string
): Promise<string | null> {
  if (!/^[a-zA-Z\s.'-]+$/.test(declaredDistrict) && !/[\u0900-\u097F]/.test(declaredDistrict)) return null;
  const centroid = polygonCentroid(polygon);
  if (!centroid) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${centroid.lat}&lon=${centroid.lng}&zoom=10`,
      {
        headers: {
          'User-Agent': 'KittaVerified/1.0 (parcel-district-check)',
          // Ask for English names; the canonicaliser below still handles
          // Devanagari responses (e.g. "Ã Â¤ÂªÃ Â¤Â°Ã Â¥ÂÃ Â¤Â¸Ã Â¤Â¾ Ã Â¤Å“Ã Â¤Â¿Ã Â¤Â²Ã Â¥ÂÃ Â¤Â²Ã Â¤Â¾" Ã¢â€ â€™ "parsa").
          'accept-language': 'en',
        },
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const detected: string | undefined = data.address?.county || data.address?.state_district;
    if (!detected) return null;
    if (districtsMatch(detected, declaredDistrict) === false) {
      return `Plot location district (${detected}) does not match declared district (${declaredDistrict}). Draw the boundary on the actual parcel land.`;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

// Pin functions near the Supabase pooler region (ap-northeast-2 = Seoul)
// to minimise per-query round-trip latency.
export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return noStoreJson({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const ownerIdParam = searchParams.get('ownerId');
    const isAdmin = user.role === Role.ADMIN;
    const isBuyer = user.role === Role.BUYER || user.role === Role.COMPANY;
    const isOwner = user.role === Role.OWNER || user.role === Role.USER;

    if (!isAdmin && !isBuyer && !isOwner) {
      return noStoreJson({ error: 'Forbidden.' }, { status: 403 });
    }
    if (!isAdmin && ownerIdParam && ownerIdParam !== user.id) {
      return noStoreJson({ error: 'Forbidden.' }, { status: 403 });
    }

    const whereClause: Prisma.ParcelListingWhereInput = {};
    if (isAdmin && statusParam && ['PENDING', 'VERIFIED', 'REJECTED'].includes(statusParam.toUpperCase())) {
      whereClause.status = statusParam.toUpperCase() as VerificationStatus;
    }
    if (isAdmin && ownerIdParam) whereClause.ownerId = ownerIdParam;
    if (isBuyer) whereClause.listingStatus = ListingStatus.LIVE;
    if (isOwner) whereClause.ownerId = user.id;

    const listings = await prisma.parcelListing.findMany({
      where: whereClause,
      include: {
        owner: {
          select: { id: true, name: true, companyName: true, ...(isAdmin ? { email: true } : {}) },
        },
        landVerification: {
          select: {
            district: true, municipality: true, wardNo: true, kittaNo: true, sheetNo: true,
            malpotVerified: true, noEncumbranceConfirmed: true, napiMapVerified: true, taxCleared: true,
            status: true, verifiedAt: true, rejectionReason: true,
            lalpurjaFileKey: true, citizenshipFileKey: true, naksaFileKey: true, taxReceiptFileKey: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const safeListings = listings.map(({ landVerification, landParcelId, ...listing }) => ({
      ...listing,
      // Parcel registry identifiers stay with the plot owner and admins only;
      // buyers see the verification outcome, not registry identifiers.
      ...(isBuyer ? {} : { landParcelId }),
      landVerification: landVerification
        ? {
            ...(isBuyer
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
    return noStoreJson({ listings: safeListings });
  } catch (error) {
    console.error('Failed to fetch listings:', error);
    return noStoreJson({ error: 'Failed to fetch listings.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return noStoreJson({ error: 'Unauthorized. Please sign in or register an account first.' }, { status: 401 });
    }
    const rl = await checkRateLimit(request, { name: 'listings:create', limit: 10, windowMs: 10 * 60 * 1000, keySuffix: user.id });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many listing submissions. Please wait before submitting again.');
    if (user.role !== Role.OWNER && user.role !== Role.USER) {
      return noStoreJson({ error: 'Only landowners can register a listing.' }, { status: 403 });
    }

    const body = await request.json();
    const { title, description, locationName, latitude, longitude, areaHectares, landUse, price, boundaryGeoJson } = body;
    const landDetails = parseLandVerificationInput(body.landVerification, user.id);

    if (!title || !locationName || latitude === undefined || longitude === undefined || !areaHectares) {
      return noStoreJson({ error: 'Missing required listing details (title, location, coordinates, area).' }, { status: 400 });
    }
    if (!landDetails) {
      return noStoreJson(
        { error: 'Complete the required land registry, citizenship, and document fields.' },
        { status: 422 }
      );
    }
    if (!boundaryGeoJson) {
      return noStoreJson(
        { error: 'Plot boundary required: draw the listing polygon on the map before submitting.' },
        { status: 422 }
      );
    }

    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    const claimedArea = Number(areaHectares);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum) || !Number.isFinite(claimedArea) || claimedArea <= 0) {
      return noStoreJson({ error: 'Provide valid coordinates and a positive plot area.' }, { status: 400 });
    }
    const cleanLandParcelId = `${landDetails.district}/${landDetails.municipality}/W${landDetails.wardNo}/${landDetails.kittaNo}`;

    if (!isInsideNepal(latNum, lngNum)) {
      return noStoreJson({ error: 'GPS point must be inside Nepal. This platform is Nepal-first.' }, { status: 422 });
    }

    const boundary = validateBoundary(boundaryGeoJson, claimedArea);
    if (!boundary.ok || !boundary.polygon || boundary.measuredAreaHectares == null) {
      return noStoreJson({ error: boundary.error || 'Invalid plot boundary.' }, { status: 422 });
    }

    // The drawn plot must actually be in the declared district.
    const mismatch = await districtMismatch(
      boundary.polygon as { coordinates: number[][][] },
      landDetails.district
    );
    if (mismatch) {
      return noStoreJson({ error: mismatch }, { status: 422 });
    }

    const existingClaim = await prisma.parcelListing.findFirst({ where: { landParcelId: cleanLandParcelId } });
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
      return noStoreJson(
        { error: 'This registered land parcel has already been submitted and cannot be claimed twice.' },
        { status: 409 }
      );
    }

    let lalpurjaSha256: string;
    try {
      lalpurjaSha256 = await validateLandDocumentKeys(user.id, landDetails.keys);
    } catch (error) {
      return noStoreJson(
        { error: error instanceof Error ? error.message : 'Uploaded verification documents could not be validated.' },
        { status: 422 }
      );
    }

    const measuredArea = boundary.measuredAreaHectares;

    // Reject exact reuse of the same lalpurja scan across two different listings
    const duplicateLalpurja = await prisma.landVerification.findFirst({
      where: { lalpurjaSha256 },
      select: { id: true },
    });
    if (duplicateLalpurja) {
      return noStoreJson(
        { error: 'This exact lalpurja document has already been uploaded for another parcel listing.' },
        { status: 409 }
      );
    }

    // Reject boundaries that overlap any existing active/pending parcel (~5.5 km pre-filter)
    const serverCentroid = boundary.centroid ?? { lat: latNum, lng: lngNum };
    const nearbyListings = await prisma.parcelListing.findMany({
      where: {
        status: { not: VerificationStatus.REJECTED },
        boundaryGeoJson: { not: null },
        latitude: { gte: serverCentroid.lat - 0.05, lte: serverCentroid.lat + 0.05 },
        longitude: { gte: serverCentroid.lng - 0.05, lte: serverCentroid.lng + 0.05 },
      },
      select: { id: true, boundaryGeoJson: true },
    });
    for (const nearby of nearbyListings) {
      const existingPoly = parseBoundaryGeoJson(nearby.boundaryGeoJson);
      if (existingPoly && polygonsOverlap(boundary.polygon, existingPoly)) {
        return noStoreJson(
          {
            error:
              'This drawn boundary overlaps an existing active or pending parcel. Adjust the polygon to match your exact kitta boundary.',
          },
          { status: 409 }
        );
      }
    }
    const priceNum = price != null && price !== '' ? Number(price) : null;
    if (priceNum != null && (!Number.isFinite(priceNum) || priceNum < 0)) {
      return noStoreJson({ error: 'Price must be a non-negative number.' }, { status: 400 });
    }

    const listing = await prisma.$transaction(async (tx) => {
      const created = await tx.parcelListing.create({
        data: {
          ownerId: user.id,
          title: String(title).trim(),
          description: description
            ? String(description).trim()
            : 'Parcel registered for document verification (Nepali land marketplace).',
          locationName: String(locationName).trim(),
          // Always store the server-computed centroid from the validated polygon
          latitude: serverCentroid.lat,
          longitude: serverCentroid.lng,
          areaHectares: claimedArea,
          measuredAreaHectares: measuredArea,
          landUse: landUse ? String(landUse).trim() : null,
          price: priceNum,
          landParcelId: cleanLandParcelId,
          status: VerificationStatus.PENDING,
          listingStatus: ListingStatus.PENDING_REVIEW,
          boundaryGeoJson: JSON.stringify(boundary.polygon),
        },
      });

      await tx.landVerification.create({
        data: {
          id: randomUUID(),
          listingId: created.id,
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

    await clearPlatformCaches();

    const refreshed = await prisma.parcelListing.findUnique({
      where: { id: listing.id },
      include: {
        landVerification: {
          select: {
            district: true, municipality: true, wardNo: true, kittaNo: true, status: true,
            malpotVerified: true, noEncumbranceConfirmed: true, napiMapVerified: true, taxCleared: true,
          },
        },
      },
    });

    outcome = 'success';
    return noStoreJson(
      {
        message: `Listing plot registered. Boundary ${measuredArea} ha measured. Land documents are pending admin review.`,
        listing: refreshed,
      }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return noStoreJson(
        { error: 'This registered land parcel has already been submitted and cannot be claimed twice.' },
        { status: 409 }
      );
    }
    console.error('Failed to register listing plot:', error);
    return noStoreJson({ error: 'Failed to register listing plot.' }, { status: 500 });
  } finally {
    metric('land_verification.submissions', 1, { outcome });
    metric('land_verification.submission_duration_ms', performance.now() - startedAt);
  }
}
