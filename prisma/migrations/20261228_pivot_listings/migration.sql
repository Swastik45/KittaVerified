BEGIN;

-- Pivot: carbon-credit machinery -> verified land parcel listings.
-- Drops credit/NDVI tables and columns; adds listing lifecycle,
-- photos, inquiry threads, messages, offers.

-- 1. LandVerification: drop credit-transaction link
ALTER TABLE public."LandVerification"
  DROP CONSTRAINT IF EXISTS "LandVerification_tx_fkey",
  DROP COLUMN IF EXISTS "transactionId";

-- 2. Drop credit/NDVI tables (ledger append-only triggers die with them)
DROP TABLE IF EXISTS public."CarbonPurchase" CASCADE;
DROP TABLE IF EXISTS public."CarbonTransaction" CASCADE;
DROP TABLE IF EXISTS public."NdviObservation" CASCADE;
DROP TYPE IF EXISTS public."PurchaseStatus";

-- 3. Plantation: prune credit/NDVI fields, add listing fields
ALTER TABLE public."Plantation"
  DROP COLUMN IF EXISTS "treeSpecies",
  DROP COLUMN IF EXISTS "treeCount",
  DROP COLUMN IF EXISTS "ndviScore",
  DROP COLUMN IF EXISTS "totalCreditsIssued",
  DROP COLUMN IF EXISTS "creditsRemaining",
  DROP COLUMN IF EXISTS "documentUrl",
  DROP COLUMN IF EXISTS "isOwnershipVerified";

CREATE TYPE public."ListingStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'LIVE', 'UNDER_OFFER', 'SOLD', 'WITHDRAWN');

ALTER TABLE public."Plantation"
  ADD COLUMN "landUse" text,
  ADD COLUMN "price" double precision,
  ADD COLUMN "listingStatus" public."ListingStatus" NOT NULL DEFAULT 'DRAFT';

CREATE INDEX "Plantation_listingStatus_idx" ON public."Plantation" ("listingStatus");

-- 4. New tables: photos, inquiry threads, messages, offers
CREATE TABLE public."ListingPhoto" (
  id text NOT NULL,
  "plantationId" text NOT NULL,
  "fileKey" text NOT NULL,
  caption text,
  "sortOrder" integer NOT NULL DEFAULT 0,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ListingPhoto_pkey" PRIMARY KEY (id),
  CONSTRAINT "ListingPhoto_plantationId_fkey"
    FOREIGN KEY ("plantationId") REFERENCES public."Plantation" (id)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX "ListingPhoto_plantationId_idx" ON public."ListingPhoto" ("plantationId");

CREATE TABLE public."InquiryThread" (
  id text NOT NULL,
  "plantationId" text NOT NULL,
  "buyerId" text NOT NULL,
  "ownerId" text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN',
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) NOT NULL,
  CONSTRAINT "InquiryThread_pkey" PRIMARY KEY (id),
  CONSTRAINT "InquiryThread_plantationId_fkey"
    FOREIGN KEY ("plantationId") REFERENCES public."Plantation" (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "InquiryThread_buyerId_fkey"
    FOREIGN KEY ("buyerId") REFERENCES public."User" (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT "InquiryThread_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES public."User" (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT "InquiryThread_plantationId_buyerId_key" UNIQUE ("plantationId", "buyerId")
);
CREATE INDEX "InquiryThread_buyerId_idx" ON public."InquiryThread" ("buyerId");
CREATE INDEX "InquiryThread_ownerId_idx" ON public."InquiryThread" ("ownerId");
CREATE INDEX "InquiryThread_plantationId_idx" ON public."InquiryThread" ("plantationId");

CREATE TABLE public."Message" (
  id text NOT NULL,
  "threadId" text NOT NULL,
  "senderId" text NOT NULL,
  body text,
  "attachmentKey" text,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Message_pkey" PRIMARY KEY (id),
  CONSTRAINT "Message_threadId_fkey"
    FOREIGN KEY ("threadId") REFERENCES public."InquiryThread" (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT "Message_senderId_fkey"
    FOREIGN KEY ("senderId") REFERENCES public."User" (id)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX "Message_threadId_idx" ON public."Message" ("threadId");
CREATE INDEX "Message_createdAt_idx" ON public."Message" ("createdAt");

CREATE TABLE public."Offer" (
  id text NOT NULL,
  "threadId" text NOT NULL,
  "fromUserId" text NOT NULL,
  amount numeric(18, 2) NOT NULL,
  terms text,
  status text NOT NULL DEFAULT 'PENDING',
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Offer_pkey" PRIMARY KEY (id),
  CONSTRAINT "Offer_threadId_fkey"
    FOREIGN KEY ("threadId") REFERENCES public."InquiryThread" (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT "Offer_fromUserId_fkey"
    FOREIGN KEY ("fromUserId") REFERENCES public."User" (id)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX "Offer_threadId_idx" ON public."Offer" ("threadId");

COMMIT;
