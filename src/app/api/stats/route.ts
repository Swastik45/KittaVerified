import { NextResponse } from 'next/server';
import prisma from '@/lib/dbconnect';
import { ListingStatus, VerificationStatus, Role } from '@prisma/client';
import { getCache, setCache } from '@/lib/redis';

const STATS_CACHE_KEY = 'carbon:stats:global';
const CDN_TTL_SECONDS = 30;

// Dynamic: avoids DB access at build/prerender time (CI builds without a database).
export const dynamic = 'force-dynamic';
// Run beside the Supabase DB (ap-northeast-2 / Seoul). Without this the function
// ran in the default US region and every cache miss crossed the Pacific.
export const preferredRegion = 'icn1';

// Edge cache: the landing page fetches this on every visit, so let Vercel's CDN
// answer most requests without invoking the function at all.
const CACHE_HEADERS = {
  'Cache-Control': `public, s-maxage=${CDN_TTL_SECONDS}, stale-while-revalidate=300`,
};

export async function GET() {
  try {
    const cachedStats = await getCache(STATS_CACHE_KEY);
    if (cachedStats) {
      return NextResponse.json(JSON.parse(cachedStats), { headers: CACHE_HEADERS });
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

    await setCache(STATS_CACHE_KEY, JSON.stringify(statsResult), CDN_TTL_SECONDS);
    return NextResponse.json(statsResult, { headers: CACHE_HEADERS });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to calculate platform statistics.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
