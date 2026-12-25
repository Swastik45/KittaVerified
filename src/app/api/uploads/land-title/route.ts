import { randomUUID } from 'node:crypto';
import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import { Role } from '@prisma/client';
import { getUserFromRequest } from '@/lib/session';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import {
  detectLandDocumentType,
  hashLandDocument,
  isLandDocumentType,
  LAND_DOCUMENT_MAX_BYTES,
  LAND_VERIFICATION_BUCKET,
} from '@/lib/landVerification';

export const preferredRegion = 'icn1';

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'error';

  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Sign in to upload documents.' }, { status: 401 });
    }
    if (user.role !== Role.OWNER && user.role !== Role.USER) {
      return NextResponse.json({ error: 'Only landowners can upload verification documents.' }, { status: 403 });
    }
    const rl = await checkRateLimit(request, { name: 'upload:land-title', limit: 20, windowMs: 10 * 60 * 1000, keySuffix: user.id });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many document uploads. Please wait before uploading again.');

    const form = await request.formData();
    const file = form.get('file');
    const documentType = form.get('documentType');

    if (!file || !(file instanceof File) || !isLandDocumentType(documentType)) {
      return NextResponse.json(
        { error: 'Choose a PDF or image and specify a valid land document type.' },
        { status: 400 }
      );
    }
    if (file.size <= 0 || file.size > LAND_DOCUMENT_MAX_BYTES) {
      return NextResponse.json({ error: 'File must be between 1 byte and 8 MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectLandDocumentType(buffer);
    if (!detected || (file.type && file.type !== detected.mimeType)) {
      return NextResponse.json(
        { error: 'File content must match a supported PDF, JPG, PNG, or WEBP document.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { error: bucketError } = await supabase.storage.createBucket(LAND_VERIFICATION_BUCKET, {
      public: false,
      fileSizeLimit: LAND_DOCUMENT_MAX_BYTES,
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    });
    if (bucketError && !/already exists|duplicate/i.test(bucketError.message)) {
      throw new Error(`Unable to prepare private document storage: ${bucketError.message}`);
    }
    const { data: bucket, error: bucketInfoError } = await supabase.storage.getBucket(LAND_VERIFICATION_BUCKET);
    if (bucketInfoError || !bucket || bucket.public) {
      throw new Error('Land verification storage must be a private bucket.');
    }

    const fileKey = `${user.id}/${documentType}/${randomUUID()}.${detected.extension}`;
    const { error: uploadError } = await supabase.storage
      .from(LAND_VERIFICATION_BUCKET)
      .upload(fileKey, buffer, { contentType: detected.mimeType, upsert: false });

    if (uploadError) {
      throw new Error(`Private document upload failed: ${uploadError.message}`);
    }

    outcome = 'success';
    return NextResponse.json(
      {
        message: 'Document uploaded to private storage.',
        fileKey,
        fileName: file.name,
        sha256: documentType === 'lalpurja' ? hashLandDocument(buffer) : undefined,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Land verification document upload failed:', error);
    return NextResponse.json({ error: 'Document upload failed. Please try again.' }, { status: 500 });
  } finally {
    metric('land_verification.document_uploads', 1, { outcome });
    metric('land_verification.document_upload_duration_ms', performance.now() - startedAt);
  }
}
