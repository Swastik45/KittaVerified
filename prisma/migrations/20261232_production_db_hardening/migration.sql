BEGIN;

-- =============================================================================
-- Production DB Hardening Migration
-- 1. Convert free-form status TEXT columns to proper Postgres ENUMs
-- 2. Standardize timestamps to timestamptz(6) (UTC)
-- 3. Drop redundant / superseded indexes
-- 4. Add composite, FK, and partial-unique indexes matching real app queries
-- 5. Add CHECK constraints for domain invariants
-- =============================================================================

-- 1. Enums --------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public."InquiryThreadStatus" AS ENUM ('OPEN', 'CLOSED', 'ARCHIVED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public."OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public."LandVerification"
  ALTER COLUMN status DROP DEFAULT,
  ALTER COLUMN status TYPE public."VerificationStatus" USING status::public."VerificationStatus",
  ALTER COLUMN status SET DEFAULT 'PENDING'::public."VerificationStatus";

ALTER TABLE public."InquiryThread"
  ALTER COLUMN status DROP DEFAULT,
  ALTER COLUMN status TYPE public."InquiryThreadStatus" USING status::public."InquiryThreadStatus",
  ALTER COLUMN status SET DEFAULT 'OPEN'::public."InquiryThreadStatus";

ALTER TABLE public."Offer"
  ALTER COLUMN status DROP DEFAULT,
  ALTER COLUMN status TYPE public."OfferStatus" USING status::public."OfferStatus",
  ALTER COLUMN status SET DEFAULT 'PENDING'::public."OfferStatus";

-- 2. Standardize timestamps to timestamptz(6) ---------------------------------
ALTER TABLE public."User"
  ALTER COLUMN "createdAt" TYPE timestamptz(6) USING "createdAt" AT TIME ZONE 'UTC',
  ALTER COLUMN "updatedAt" TYPE timestamptz(6) USING "updatedAt" AT TIME ZONE 'UTC',
  ALTER COLUMN "otpExpiresAt" TYPE timestamptz(6) USING "otpExpiresAt" AT TIME ZONE 'UTC',
  ALTER COLUMN "otpSentAt" TYPE timestamptz(6) USING "otpSentAt" AT TIME ZONE 'UTC',
  ALTER COLUMN "resetOtpExpiresAt" TYPE timestamptz(6) USING "resetOtpExpiresAt" AT TIME ZONE 'UTC';

ALTER TABLE public."ParcelListing"
  ALTER COLUMN "createdAt" TYPE timestamptz(6) USING "createdAt" AT TIME ZONE 'UTC',
  ALTER COLUMN "updatedAt" TYPE timestamptz(6) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE public."ListingPhoto"
  ALTER COLUMN "createdAt" TYPE timestamptz(6) USING "createdAt" AT TIME ZONE 'UTC';

ALTER TABLE public."InquiryThread"
  ALTER COLUMN "createdAt" TYPE timestamptz(6) USING "createdAt" AT TIME ZONE 'UTC',
  ALTER COLUMN "updatedAt" TYPE timestamptz(6) USING "updatedAt" AT TIME ZONE 'UTC';

ALTER TABLE public."Message"
  ALTER COLUMN "createdAt" TYPE timestamptz(6) USING "createdAt" AT TIME ZONE 'UTC';

ALTER TABLE public."Offer"
  ALTER COLUMN "createdAt" TYPE timestamptz(6) USING "createdAt" AT TIME ZONE 'UTC';

-- 3. Drop redundant & superseded indexes --------------------------------------
-- User.email is already UNIQUE (unique B-tree index exists)
DROP INDEX IF EXISTS public."User_email_idx";
-- InquiryThread(listingId) is the leftmost prefix of InquiryThread_listingId_buyerId_key
DROP INDEX IF EXISTS public."InquiryThread_listingId_idx";

-- Superseded by composite leftmost-prefix indexes added below
DROP INDEX IF EXISTS public."ParcelListing_ownerId_idx";
DROP INDEX IF EXISTS public."ParcelListing_status_idx";
DROP INDEX IF EXISTS public."ParcelListing_listingStatus_idx";
DROP INDEX IF EXISTS public."InquiryThread_buyerId_idx";
DROP INDEX IF EXISTS public."InquiryThread_ownerId_idx";
DROP INDEX IF EXISTS public."Message_threadId_idx";
DROP INDEX IF EXISTS public."Message_createdAt_idx";

-- 4. Add production composite, FK, and partial-unique indexes -----------------
CREATE INDEX IF NOT EXISTS "ParcelListing_ownerId_createdAt_idx"
  ON public."ParcelListing" ("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "ParcelListing_status_createdAt_idx"
  ON public."ParcelListing" ("status", "createdAt");
CREATE INDEX IF NOT EXISTS "ParcelListing_listingStatus_createdAt_idx"
  ON public."ParcelListing" ("listingStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "ParcelListing_latitude_longitude_idx"
  ON public."ParcelListing" ("latitude", "longitude");

CREATE INDEX IF NOT EXISTS "InquiryThread_buyerId_updatedAt_idx"
  ON public."InquiryThread" ("buyerId", "updatedAt");
CREATE INDEX IF NOT EXISTS "InquiryThread_ownerId_updatedAt_idx"
  ON public."InquiryThread" ("ownerId", "updatedAt");

CREATE INDEX IF NOT EXISTS "Message_threadId_createdAt_idx"
  ON public."Message" ("threadId", "createdAt");
CREATE INDEX IF NOT EXISTS "Message_senderId_idx"
  ON public."Message" ("senderId");

CREATE INDEX IF NOT EXISTS "Offer_fromUserId_idx"
  ON public."Offer" ("fromUserId");

CREATE INDEX IF NOT EXISTS "LandVerification_status_idx"
  ON public."LandVerification" ("status");
CREATE INDEX IF NOT EXISTS "LandVerification_verifiedByUserId_idx"
  ON public."LandVerification" ("verifiedByUserId");

-- Race-safe uniqueness for uploaded lalpurja document hashes (allows NULLs)
CREATE UNIQUE INDEX IF NOT EXISTS "LandVerification_lalpurjaSha256_unique"
  ON public."LandVerification" ("lalpurjaSha256")
  WHERE "lalpurjaSha256" IS NOT NULL;

-- 5. Domain CHECK constraints -------------------------------------------------
DO $$ BEGIN
  ALTER TABLE public."ParcelListing"
    ADD CONSTRAINT "ParcelListing_area_positive_chk" CHECK ("areaHectares" > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public."ParcelListing"
    ADD CONSTRAINT "ParcelListing_measuredArea_positive_chk"
    CHECK ("measuredAreaHectares" IS NULL OR "measuredAreaHectares" > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public."ParcelListing"
    ADD CONSTRAINT "ParcelListing_price_nonneg_chk"
    CHECK ("price" IS NULL OR "price" >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public."ParcelListing"
    ADD CONSTRAINT "ParcelListing_lat_bounds_chk"
    CHECK ("latitude" BETWEEN -90 AND 90);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public."ParcelListing"
    ADD CONSTRAINT "ParcelListing_lng_bounds_chk"
    CHECK ("longitude" BETWEEN -180 AND 180);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public."Offer"
    ADD CONSTRAINT "Offer_amount_positive_chk" CHECK ("amount" > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public."ListingPhoto"
    ADD CONSTRAINT "ListingPhoto_sortOrder_nonneg_chk" CHECK ("sortOrder" >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public."User"
    ADD CONSTRAINT "User_otpAttempts_nonneg_chk" CHECK ("otpAttempts" >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

COMMIT;
