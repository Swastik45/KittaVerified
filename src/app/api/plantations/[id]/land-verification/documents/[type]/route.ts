import { NextResponse } from 'next/server';
import { Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { LAND_VERIFICATION_BUCKET, LandDocumentType } from '@/lib/landVerification';

type RouteContext = { params: { id: string; type: string } };

const DOCUMENT_FIELD: Record<LandDocumentType, 'lalpurjaFileKey' | 'citizenshipFileKey' | 'naksaFileKey' | 'taxReceiptFileKey'> = {
  lalpurja: 'lalpurjaFileKey',
  citizenship: 'citizenshipFileKey',
  naksa: 'naksaFileKey',
  taxReceipt: 'taxReceiptFileKey',
};

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    if (!(params.type in DOCUMENT_FIELD)) {
      return NextResponse.json({ error: 'Document type not found.' }, { status: 404 });
    }

    const plantation = await prisma.plantation.findUnique({
      where: { id: params.id },
      select: { id: true, farmerId: true },
    });
    if (!plantation) return NextResponse.json({ error: 'Plantation not found.' }, { status: 404 });
    if (user.role !== Role.ADMIN && plantation.farmerId !== user.id) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const verification = await prisma.landVerification.findUnique({
      where: { plantationId: plantation.id },
      select: { [DOCUMENT_FIELD[params.type as LandDocumentType]]: true },
    });
    const fileKey = verification?.[DOCUMENT_FIELD[params.type as LandDocumentType]];
    if (!fileKey) return NextResponse.json({ error: 'Document not found.' }, { status: 404 });

    const { data, error } = await getSupabaseAdmin()
      .storage.from(LAND_VERIFICATION_BUCKET)
      .createSignedUrl(fileKey, 60);
    if (error || !data?.signedUrl) {
      throw new Error('Private document link could not be created.');
    }

    return NextResponse.json(
      { url: data.signedUrl, expiresInSeconds: 60 },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Failed to authorize land document read:', error);
    return NextResponse.json({ error: 'Failed to retrieve document.' }, { status: 500 });
  }
}
