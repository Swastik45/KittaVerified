import { NextResponse } from 'next/server';
import { getCache, setCache } from '@/lib/redis';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

// Run beside the Supabase DB (ap-northeast-2 / Seoul) and cache Nominatim responses.
export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

const GEO_CACHE_TTL_SECONDS = 3600;
const CDN_CACHE_HEADER = 'public, s-maxage=86400, stale-while-revalidate=604800';

/**
 * Forward-geocode a place name (e.g. "Lalitpur, Nepal") via Nominatim.
 * Public, non-session endpoint cached in L1/L2 memory + CDN edge.
 */
export async function GET(request: Request) {
  try {
    const rl = await checkRateLimit(request, { name: 'geo:search', limit: 30, windowMs: 60 * 1000 });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many location searches. Please slow down.');
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    if (q.length < 2) {
      return NextResponse.json(
        { error: 'Search query is required.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const cacheKey = `geo:search:${q.toLowerCase()}`;
    const cached = await getCache(cacheKey);
    if (cached) {
      return new NextResponse(cached, {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': CDN_CACHE_HEADER,
          'X-Cache': 'HIT',
        },
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&addressdetails=1`,
      {
        headers: { 'User-Agent': 'KittaVerified/1.0 (place-search)', 'accept-language': 'en' },
        signal: controller.signal,
      }
    );
    clearTimeout(timeoutId);

    if (!response.ok) {
      return NextResponse.json(
        { error: `Geocoder HTTP ${response.status}` },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const data = await response.json();
    const results = (Array.isArray(data) ? data : []).map((item: any) => ({
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      label: item.display_name as string,
      type: item.type as string,
    }));

    const payload = JSON.stringify({ results });
    await setCache(cacheKey, payload, GEO_CACHE_TTL_SECONDS);

    return new NextResponse(payload, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': CDN_CACHE_HEADER,
        'X-Cache': 'MISS',
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Place search failed.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
