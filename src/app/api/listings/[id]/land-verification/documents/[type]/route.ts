import { Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { noStoreJson } from '@/lib/http';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { LAND_VERIFICATION_BUCKET, LandDocumentType } from '@/lib/landVerification';

type RouteContext = { params: { id: string; type: string } };

const DOCUMENT_FIELD: Record<
  LandDocumentType,
  'lalpurjaFileKey' | 'citizenshipFileKey' | 'naksaFileKey' | 'taxReceiptFileKey'
> = {
  lalpurja: 'lalpurjaFileKey',
  citizenship: 'citizenshipFileKey',
  naksa: 'naksaFileKey',
  taxReceipt: 'taxReceiptFileKey',
};

function mimeFromKey(fileKey: string): string {
  const lower = fileKey.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return noStoreJson({ error: 'Unauthorized.' }, { status: 401 });
    if (!(params.type in DOCUMENT_FIELD)) {
      return noStoreJson({ error: 'Document type not found.' }, { status: 404 });
    }

    const listing = await prisma.parcelListing.findUnique({
      where: { id: params.id },
      select: { id: true, ownerId: true },
    });
    if (!listing) return noStoreJson({ error: 'Listing not found.' }, { status: 404 });
    if (user.role !== Role.ADMIN && listing.ownerId !== user.id) {
      return noStoreJson({ error: 'Forbidden.' }, { status: 403 });
    }

    const verification = await prisma.landVerification.findUnique({
      where: { listingId: listing.id },
      select: { [DOCUMENT_FIELD[params.type as LandDocumentType]]: true },
    });
    const rawKey = verification?.[DOCUMENT_FIELD[params.type as LandDocumentType]];
    if (typeof rawKey !== 'string' || !rawKey) {
      return noStoreJson({ error: 'Document not found.' }, { status: 404 });
    }
    const fileKey: string = rawKey;

    const { searchParams } = new URL(request.url);
    const stream = searchParams.get('stream') === '1';

    // Authenticated same-origin proxy: avoids Supabase signed-URL JWT exp / clock-skew
    // failures on inline previews while keeping the bucket strictly private & auth-checked.
    if (stream) {
      const { data: blob, error } = await getSupabaseAdmin()
        .storage.from(LAND_VERIFICATION_BUCKET)
        .download(fileKey);
      if (error || !blob) {
        return noStoreJson({ error: 'Document could not be downloaded.' }, { status: 404 });
      }
      const bytes = await blob.arrayBuffer();
      const contentType = blob.type || mimeFromKey(fileKey);
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `inline; filename="${params.type}.${fileKey.split('.').pop() || 'bin'}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const SIGNED_URL_TTL_SECONDS = 600;
    const { data, error } = await getSupabaseAdmin()
      .storage.from(LAND_VERIFICATION_BUCKET)
      .createSignedUrl(fileKey, SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      throw new Error('Private document link could not be created.');
    }

    return noStoreJson({
      url: data.signedUrl,
      streamUrl: `/api/listings/${listing.id}/land-verification/documents/${params.type}?stream=1`,
      mimeType: mimeFromKey(fileKey),
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
    });
  } catch (error) {
    console.error('Failed to authorize land document read:', error);
    return noStoreJson({ error: 'Failed to retrieve document.' }, { status: 500 });
  }
}
