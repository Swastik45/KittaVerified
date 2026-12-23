BEGIN;

-- 1. Make CarbonTransaction safer (exact numbers, timezone, RESTRICT deletes)
ALTER TABLE public."CarbonTransaction"
  ALTER COLUMN amount TYPE numeric(18, 6) USING amount::numeric(18, 6),
  ALTER COLUMN credits TYPE numeric(18, 6) USING credits::numeric(18, 6),
  ALTER COLUMN "totalPrice" TYPE numeric(18, 2) USING "totalPrice"::numeric(18, 2),
  ALTER COLUMN "createdAt" TYPE timestamptz USING "createdAt" AT TIME ZONE 'UTC';

ALTER TABLE public."CarbonTransaction"
  DROP CONSTRAINT IF EXISTS "CarbonTransaction_plantationId_fkey",
  DROP CONSTRAINT IF EXISTS "CarbonTransaction_userId_fkey";

ALTER TABLE public."CarbonTransaction"
  ADD CONSTRAINT "CarbonTransaction_plantationId_fkey"
    FOREIGN KEY ("plantationId") REFERENCES public."Plantation" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  ADD CONSTRAINT "CarbonTransaction_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."User" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

-- 2. Create the Nepal Lalpurja verification table
CREATE TABLE IF NOT EXISTS public."LandVerification" (
  id text NOT NULL,
  "transactionId" text NOT NULL,
  district text NOT NULL,
  municipality text NOT NULL,
  "wardNo" text NOT NULL,
  "kittaNo" text NOT NULL,
  "sheetNo" text NULL,
  "ownerCitizenshipNo" text NOT NULL,
  "lalpurjaFileKey" text NULL,
  "lalpurjaSha256" text NULL,
  "citizenshipFileKey" text NULL,
  "naksaFileKey" text NULL,
  "taxReceiptFileKey" text NULL,
  "malpotVerified" boolean NOT NULL DEFAULT false,
  "noEncumbranceConfirmed" boolean NOT NULL DEFAULT false,
  "napiMapVerified" boolean NOT NULL DEFAULT false,
  "taxCleared" boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'PENDING',
  "verifiedByUserId" text NULL,
  "verifiedAt" timestamptz NULL,
  "revokedAt" timestamptz NULL,
  "rejectionReason" text NULL,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LandVerification_pkey" PRIMARY KEY (id),
  CONSTRAINT "LandVerification_tx_fkey"
    FOREIGN KEY ("transactionId") REFERENCES public."CarbonTransaction" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "LandVerification_reviewer_fkey"
    FOREIGN KEY ("verifiedByUserId") REFERENCES public."User" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS "LandVerification_parcel_idx"
  ON public."LandVerification" (district, municipality, "wardNo", "kittaNo");

COMMIT;