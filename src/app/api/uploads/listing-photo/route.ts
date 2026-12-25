import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/session';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import {
  detectLandDocumentType,
  LAND_DOCUMENT_MAX_BYTES,
  LISTING_PHOTOS_BUCKET,
} from '@/lib/landVerification';

/** Upload a listing/thread photo to private storage. Returns an attachment key bound to the uploader. */
export const preferredRegion = 'icn1';

export async function POST(request: Request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized. Sign in to upload photos.' }, { status: 401 });
    const rl = await checkRateLimit(request, { name: 'upload:listing-photo', limit: 20, windowMs: 10 * 60 * 1000, keySuffix: user.id });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many photo uploads. Please wait before uploading again.');

    const form = await request.formData();
    const file = form.get('file');
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Choose a photo file.' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > LAND_DOCUMENT_MAX_BYTES) {
      return NextResponse.json({ error: 'Photo must be between 1 byte and 8 MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectLandDocumentType(buffer);
    if (!detected || detected.extension === 'pdf' || (file.type && file.type !== detected.mimeType)) {
      return NextResponse.json({ error: 'Photo must be JPG, PNG, or WEBP.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error: bucketError } = await supabase.storage.createBucket(LISTING_PHOTOS_BUCKET, {
      public: false,
      fileSizeLimit: LAND_DOCUMENT_MAX_BYTES,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    });
    if (bucketError && !/already exists|duplicate/i.test(bucketError.message)) {
      throw new Error(`Unable to prepare photo storage: ${bucketError.message}`);
    }
    const { data: bucket, error: bucketInfoError } = await supabase.storage.getBucket(LISTING_PHOTOS_BUCKET);
    if (bucketInfoError || !bucket || bucket.public) {
      throw new Error('Listing photo storage must be a private bucket.');
    }

    const fileKey = `${user.id}/${randomUUID()}.${detected.extension}`;
    const { error: uploadError } = await supabase.storage
      .from(LISTING_PHOTOS_BUCKET)
      .upload(fileKey, buffer, { contentType: detected.mimeType, upsert: false });
    if (uploadError) {
      throw new Error(`Photo upload failed: ${uploadError.message}`);
    }

    return NextResponse.json(
      { message: 'Photo uploaded.', fileKey, fileName: file.name },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Listing photo upload failed:', error);
    return NextResponse.json({ error: 'Photo upload failed. Please try again.' }, { status: 500 });
  }
}
