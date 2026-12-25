import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params?.id?.trim();
    if (!id) {
      return NextResponse.json(
        { error: 'Invalid parcel ID' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const r = await prisma.parcelListing.findFirst({
      where: {
        id,
        status: 'VERIFIED',
        listingStatus: 'LIVE',
      },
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
        updatedAt: true,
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

    if (!r) {
      return NextResponse.json(
        { error: 'Verified parcel not found' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        parcel: {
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
          updatedAt: r.updatedAt,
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
        },
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (err) {
    console.error('Public parcel detail GET error:', err);
    return NextResponse.json(
      { error: 'Failed to load parcel certificate' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
