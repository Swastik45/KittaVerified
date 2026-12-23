import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export const LAND_VERIFICATION_BUCKET = 'land-verification-private';
export const LISTING_PHOTOS_BUCKET = 'listing-photos-private';
export const LAND_DOCUMENT_MAX_BYTES = 8 * 1024 * 1024;
export const LAND_DOCUMENT_TYPES = ['lalpurja', 'citizenship', 'naksa', 'taxReceipt'] as const;

export type LandDocumentType = 'lalpurja' | 'citizenship' | 'naksa' | 'taxReceipt';
export type LandDocumentKeys = Record<LandDocumentType, string>;
export type LandVerificationInput = {
  district: string;
  municipality: string;
  wardNo: string;
  kittaNo: string;
  sheetNo: string | null;
  ownerCitizenshipNo: string;
  keys: LandDocumentKeys;
};

const MIME_TYPES = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const;

export function detectLandDocumentType(
  buffer: Buffer
): { extension: keyof typeof MIME_TYPES; mimeType: string } | null {
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { extension: 'pdf', mimeType: MIME_TYPES.pdf };
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { extension: 'jpg', mimeType: MIME_TYPES.jpg };
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { extension: 'png', mimeType: MIME_TYPES.png };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { extension: 'webp', mimeType: MIME_TYPES.webp };
  }
  return null;
}

export function isLandDocumentType(value: FormDataEntryValue | null): value is LandDocumentType {
  return value === 'lalpurja' || value === 'citizenship' || value === 'naksa' || value === 'taxReceipt';
}

export function isOwnedLandDocumentKey(
  value: unknown,
  userId: string,
  type: LandDocumentType
): value is string {
  if (typeof value !== 'string') return false;
  const prefix = `${userId}/${type}/`;
  if (!value.startsWith(prefix)) return false;
  const fileName = value.slice(prefix.length);
  return /^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(fileName);
}

function isValidText(value: unknown, maximum: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maximum;
}

export function parseLandVerificationInput(
  value: unknown,
  userId: string
): LandVerificationInput | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const land = value as Record<string, unknown>;
  const fields = ['lalpurjaFileKey', 'citizenshipFileKey', 'naksaFileKey', 'taxReceiptFileKey'];
  if (
    !isValidText(land.district, 100) ||
    !isValidText(land.municipality, 100) ||
    typeof land.wardNo !== 'string' ||
    !/^[1-9]\d{0,2}$/.test(land.wardNo.trim()) ||
    !isValidText(land.kittaNo, 64) ||
    (land.sheetNo != null && typeof land.sheetNo !== 'string') ||
    (land.sheetNo != null && land.sheetNo.trim().length > 64) ||
    !isValidText(land.ownerCitizenshipNo, 64) ||
    fields.some((field) => typeof land[field] !== 'string')
  ) {
    return null;
  }

  const keys: LandDocumentKeys = {
    lalpurja: land.lalpurjaFileKey as string,
    citizenship: land.citizenshipFileKey as string,
    naksa: land.naksaFileKey as string,
    taxReceipt: land.taxReceiptFileKey as string,
  };
  if (
    Object.entries(keys).some(
      ([type, key]) => !isOwnedLandDocumentKey(key, userId, type as LandDocumentType)
    )
  ) {
    return null;
  }

  return {
    district: land.district.trim(),
    municipality: land.municipality.trim(),
    wardNo: land.wardNo.trim(),
    kittaNo: land.kittaNo.trim(),
    sheetNo: typeof land.sheetNo === 'string' && land.sheetNo.trim() ? land.sheetNo.trim() : null,
    ownerCitizenshipNo: land.ownerCitizenshipNo.trim(),
    keys,
  };
}

export function hashLandDocument(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

export async function validateLandDocumentKeys(
  userId: string,
  keys: LandDocumentKeys
): Promise<string> {
  const supabase = getSupabaseAdmin();
  await Promise.all(
    LAND_DOCUMENT_TYPES.map(async (type) => {
      const key = keys[type];
      if (!isOwnedLandDocumentKey(key, userId, type)) {
        throw new Error(`A valid ${type} document upload is required.`);
      }

      const folder = `${userId}/${type}`;
      const fileName = key.slice(folder.length + 1);
      const { data, error } = await supabase.storage.from(LAND_VERIFICATION_BUCKET).list(folder, {
        search: fileName,
        limit: 10,
      });
      if (error || !data?.some((file) => file.name === fileName)) {
        throw new Error(`The uploaded ${type} document could not be verified.`);
      }
    })
  );

  const { data, error } = await supabase.storage
    .from(LAND_VERIFICATION_BUCKET)
    .download(keys.lalpurja);
  if (error || !data) {
    throw new Error('The uploaded land title document could not be read.');
  }
  return hashLandDocument(Buffer.from(await data.arrayBuffer()));
}
