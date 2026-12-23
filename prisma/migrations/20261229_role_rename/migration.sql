BEGIN;

-- Rename legacy credit-era roles to marketplace roles:
--   FARMER -> OWNER (land lister), BUSINESS -> BUYER (parcel buyer).
-- Postgres cannot drop enum values in place, so the type is rebuilt
-- with existing user rows converted. The column DEFAULT must be dropped
-- first — otherwise it still depends on the old type and DROP TYPE fails.

ALTER TABLE public."User"
  ALTER COLUMN role DROP DEFAULT;

ALTER TABLE public."User"
  ALTER COLUMN role TYPE text USING role::text;

DROP TYPE public."Role";

CREATE TYPE public."Role" AS ENUM ('USER', 'COMPANY', 'AUDITOR', 'ADMIN', 'OWNER', 'BUYER');

ALTER TABLE public."User"
  ALTER COLUMN role TYPE public."Role"
    USING (
      CASE role
        WHEN 'FARMER' THEN 'OWNER'
        WHEN 'BUSINESS' THEN 'BUYER'
        ELSE role
      END
    )::public."Role";

ALTER TABLE public."User"
  ALTER COLUMN role SET DEFAULT 'USER';

COMMIT;
