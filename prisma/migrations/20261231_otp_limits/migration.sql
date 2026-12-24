BEGIN;

-- OTP abuse limits: failed-attempt counter (invalidate code after 5 tries)
-- and last-sent timestamp (60s resend cooldown). DB-enforced in src/lib/auth.ts;
-- no Redis dependency needed at this scale.

ALTER TABLE public."User"
  ADD COLUMN "otpAttempts" integer NOT NULL DEFAULT 0,
  ADD COLUMN "otpSentAt" timestamp(3);

COMMIT;
