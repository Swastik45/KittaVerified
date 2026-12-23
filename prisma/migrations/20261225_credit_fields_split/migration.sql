BEGIN;

-- Split the overloaded creditsIssued counter into two fields with clear semantics:
--   totalCreditsIssued = lifetime credits issued for the plot (set once at approval, immutable)
--   creditsRemaining   = unsold inventory (decremented on each marketplace purchase)
-- Backfill: remaining = current creditsIssued; total = remaining + sum of past purchases.

ALTER TABLE public."Plantation"
  ADD COLUMN "totalCreditsIssued" double precision NOT NULL DEFAULT 0,
  ADD COLUMN "creditsRemaining" double precision NOT NULL DEFAULT 0;

UPDATE public."Plantation" AS plantation
SET
  "creditsRemaining" = plantation."creditsIssued",
  "totalCreditsIssued" = plantation."creditsIssued" + COALESCE(
    (
      SELECT SUM(purchase."creditsCount")
      FROM public."CarbonPurchase" AS purchase
      WHERE purchase."plantationId" = plantation.id
    ),
    0
  );

ALTER TABLE public."Plantation"
  DROP COLUMN "creditsIssued";

COMMIT;
