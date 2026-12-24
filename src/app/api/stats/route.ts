import { NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';
import { ListingStatus, VerificationStatus, Role } from '@prisma/client';
import { getCache, setCache } from '@/lib/redis';

const STATS_CACHE_KEY = 'carbon:stats:global';

// Dynamic: avoids DB access at build/prerender time (CI builds without a database).
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cachedStats = await getCache(STATS_CACHE_KEY);
    if (cachedStats) {
      return NextResponse.json(JSON.parse(cachedStats));
    }

    const [totalListings, liveListings, pendingListings, ownersCount, buyersCount, verifiedDocs, totalHectaresAggregate] =
      await Promise.all([
        prisma.parcelListing.count(),
        prisma.parcelListing.count({ where: { listingStatus: ListingStatus.LIVE } }),
        prisma.parcelListing.count({ where: { status: VerificationStatus.PENDING } }),
        prisma.user.count({ where: { role: Role.OWNER } }),
        prisma.user.count({ where: { role: Role.BUYER } }),
        prisma.landVerification.count({ where: { status: 'VERIFIED' } }),
        prisma.parcelListing.aggregate({ _sum: { areaHectares: true } }),
      ]);

    const statsResult = {
      totalListings,
      liveListings,
      pendingListings,
      verifiedDocuments: verifiedDocs,
      ownersCount,
      buyersCount,
      totalHectares: totalHectaresAggregate._sum.areaHectares || 0,
    };

    await setCache(STATS_CACHE_KEY, JSON.stringify(statsResult), 30);
    return NextResponse.json(statsResult);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to calculate platform statistics.' }, { status: 500 });
  }
}
