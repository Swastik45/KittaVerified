BEGIN;

-- 1. Drop the denormalized wallet counter. Balances are derived from the
--    CarbonTransaction ledger (see src/lib/ledger.ts); a stored counter
--    can drift from the ledger and must not exist as a second source.
ALTER TABLE public."User"
  DROP COLUMN IF EXISTS "carbonCredits";

-- 2. Append-only ledger: block DELETE / UPDATE / TRUNCATE on financial
--    records at the database level (covers Supabase console deletes too).
--    Corrections must be new compensating rows (signed amounts), never edits.
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Ledger rows are append-only: % on % is forbidden. Write a compensating row instead.', TG_OP, TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_carbon_transaction_append_only ON public."CarbonTransaction";
CREATE TRIGGER trg_carbon_transaction_append_only
  BEFORE DELETE OR UPDATE OR TRUNCATE ON public."CarbonTransaction"
  FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_carbon_purchase_no_delete ON public."CarbonPurchase";
CREATE TRIGGER trg_carbon_purchase_no_delete
  BEFORE DELETE OR TRUNCATE ON public."CarbonPurchase"
  FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_ledger_mutation();

COMMIT;
