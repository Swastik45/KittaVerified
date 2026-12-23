BEGIN;

-- Provenance protection: a Plantation that has purchase receipts or NDVI
-- observations can no longer be hard-deleted (previously purchases and
-- observations cascade-deleted silently, erasing sale/evidence history
-- while wallet balances persisted). Matches CarbonTransaction and
-- LandVerification, which already use RESTRICT.

ALTER TABLE public."CarbonPurchase"
  DROP CONSTRAINT IF EXISTS "CarbonPurchase_plantationId_fkey";

ALTER TABLE public."CarbonPurchase"
  ADD CONSTRAINT "CarbonPurchase_plantationId_fkey"
    FOREIGN KEY ("plantationId") REFERENCES public."Plantation" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE public."NdviObservation"
  DROP CONSTRAINT IF EXISTS "NdviObservation_plantationId_fkey";

ALTER TABLE public."NdviObservation"
  ADD CONSTRAINT "NdviObservation_plantationId_fkey"
    FOREIGN KEY ("plantationId") REFERENCES public."Plantation" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

COMMIT;
