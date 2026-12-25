import { NextResponse } from 'next/server';
import { getCache, setCache } from '@/lib/redis';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

// Run beside the Supabase DB (ap-northeast-2 / Seoul) and cache Nominatim responses.
export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

const GEO_CACHE_TTL_SECONDS = 3600;
const CDN_CACHE_HEADER = 'public, s-maxage=86400, stale-while-revalidate=604800';

/**
 * Reverse-geocode lat/lng via Nominatim (server-side to avoid browser CORS).
 * Public, non-session endpoint cached in L1/L2 memory + CDN edge (~11m rounding).
 */
export async function GET(request: Request) {
  try {
    const rl = await checkRateLimit(request, { name: 'geo:reverse', limit: 30, windowMs: 60 * 1000 });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many geocoding lookups. Please slow down.');
    const { searchParams } = new URL(request.url);
    const lat = parseFloat(searchParams.get('lat') || '');
    const lng = parseFloat(searchParams.get('lng') || '');

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json(
        { error: 'Valid lat and lng are required.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const rLat = lat.toFixed(4);
    const rLng = lng.toFixed(4);
    const cacheKey = `geo:reverse:${rLat}:${rLng}`;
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
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`,
      {
        headers: {
          'User-Agent': 'KittaVerified/1.0 (plot-gps-label)',
          'accept-language': 'en',
        },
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
    const a = data.address || {};
    const place =
      a.village ||
      a.suburb ||
      a.neighbourhood ||
      a.town ||
      a.city ||
      a.municipality ||
      a.county ||
      '';
    const district = a.county || a.state_district || a.district || '';
    const state = a.state || a.region || '';
    const country = a.country || '';

    const shortLabel = [place, district, state]
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 3)
      .join(', ');

    const payload = JSON.stringify({
      lat,
      lng,
      displayName: data.display_name || shortLabel,
      shortLabel: shortLabel || data.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      place,
      district,
      state,
      country,
      regionHint:
        lng >= 85.0 && lng <= 85.6 && lat >= 27.5 && lat <= 27.9
          ? 'Kathmandu Valley (e.g. Kathmandu / Lalitpur / Bhaktapur)'
          : lng >= 82.5 && lng <= 84.0 && lat >= 27.2 && lat <= 28.0
            ? 'Western Terai (e.g. Rupandehi / Lumbini area)'
            : country || null,
    });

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
      { error: error?.message || 'Reverse geocode failed.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
