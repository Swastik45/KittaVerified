BEGIN;

ALTER TABLE public."LandVerification"
  ADD COLUMN "plantationId" text;

UPDATE public."LandVerification" AS verification
SET "plantationId" = transaction."plantationId"
FROM public."CarbonTransaction" AS transaction
WHERE verification."transactionId" = transaction.id
  AND transaction."plantationId" IS NOT NULL;

ALTER TABLE public."LandVerification"
  ALTER COLUMN "transactionId" DROP NOT NULL,
  ADD CONSTRAINT "LandVerification_plantation_fkey"
    FOREIGN KEY ("plantationId") REFERENCES public."Plantation" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

DROP INDEX IF EXISTS public."LandVerification_parcel_idx";

CREATE UNIQUE INDEX "LandVerification_parcel_key"
  ON public."LandVerification" (district, municipality, "wardNo", "kittaNo");

CREATE UNIQUE INDEX "LandVerification_plantationId_key"
  ON public."LandVerification" ("plantationId");

COMMIT;
