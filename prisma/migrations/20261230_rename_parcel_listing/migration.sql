BEGIN;

-- Rename legacy credit-era naming to parcel-listing naming:
--   Plantation -> ParcelListing, farmerId -> ownerId,
--   PlantationStatus -> VerificationStatus, plantationId -> listingId.
-- Pure renames; all data preserved.

ALTER TABLE public."Plantation" RENAME TO "ParcelListing";

ALTER TABLE public."ParcelListing" RENAME COLUMN "farmerId" TO "ownerId";

ALTER TYPE public."PlantationStatus" RENAME TO "VerificationStatus";

ALTER TABLE public."LandVerification" RENAME COLUMN "plantationId" TO "listingId";
ALTER TABLE public."ListingPhoto" RENAME COLUMN "plantationId" TO "listingId";
ALTER TABLE public."InquiryThread" RENAME COLUMN "plantationId" TO "listingId";

ALTER TABLE public."InquiryThread"
  RENAME CONSTRAINT "InquiryThread_plantationId_buyerId_key" TO "InquiryThread_listingId_buyerId_key";

ALTER TABLE public."LandVerification"
  RENAME CONSTRAINT "LandVerification_plantation_fkey" TO "LandVerification_listing_fkey";

ALTER INDEX IF EXISTS public."LandVerification_plantationId_key"
  RENAME TO "LandVerification_listingId_key";

ALTER TABLE public."ParcelListing"
  RENAME CONSTRAINT "Plantation_farmerId_fkey" TO "ParcelListing_ownerId_fkey";

COMMIT;
