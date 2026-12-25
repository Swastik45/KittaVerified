import { NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const rows = await prisma.parcelListing.findMany({
      where: {
        status: 'VERIFIED',
        listingStatus: 'LIVE',
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        description: true,
        locationName: true,
        latitude: true,
        longitude: true,
        areaHectares: true,
        measuredAreaHectares: true,
        landUse: true,
        price: true,
        boundaryGeoJson: true,
        createdAt: true,
        landVerification: {
          select: {
            district: true,
            municipality: true,
            malpotVerified: true,
            noEncumbranceConfirmed: true,
            napiMapVerified: true,
            taxCleared: true,
            verifiedAt: true,
            User: {
              select: { name: true },
            },
          },
        },
      },
    });

    const parcels = rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      locationName: r.locationName,
      latitude: r.latitude,
      longitude: r.longitude,
      areaHectares: r.areaHectares,
      measuredAreaHectares: r.measuredAreaHectares,
      landUse: r.landUse,
      price: r.price,
      boundaryGeoJson: r.boundaryGeoJson,
      createdAt: r.createdAt,
      verification: r.landVerification
        ? {
            district: r.landVerification.district,
            municipality: r.landVerification.municipality,
            malpotVerified: r.landVerification.malpotVerified,
            noEncumbranceConfirmed: r.landVerification.noEncumbranceConfirmed,
            napiMapVerified: r.landVerification.napiMapVerified,
            taxCleared: r.landVerification.taxCleared,
            verifiedAt: r.landVerification.verifiedAt,
            reviewerName: r.landVerification.User?.name ?? null,
          }
        : null,
    }));

    return NextResponse.json(
      { parcels },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (err) {
    console.error('Public parcels GET error:', err);
    return NextResponse.json(
      { error: 'Failed to load verified parcels' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
