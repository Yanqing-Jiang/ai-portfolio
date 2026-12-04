-- 014 — first-touch attribution on intake briefs and bookings (Phase 3.2).
--
-- The consult funnel had no way to tell which channel produced a brief or a
-- booking. The frontend now sends the visitor's first-touch referrer, UTM
-- parameters and landing path with the intake-brief and booking POSTs; the
-- backend sanitizes and truncates them (backend/attribution.py) and stores them
-- here. All columns are nullable: older clients and direct visits send nothing.
--
-- The CHECKs mirror the application caps so a writer that skips the API cannot
-- store unbounded visitor-controlled text. They cannot fail on existing rows,
-- because every column is new.
--
-- Idempotent: ADD COLUMN IF NOT EXISTS and drop-then-add constraints.

ALTER TABLE public.intake_briefs
    ADD COLUMN IF NOT EXISTS referrer TEXT,
    ADD COLUMN IF NOT EXISTS utm_source TEXT,
    ADD COLUMN IF NOT EXISTS utm_medium TEXT,
    ADD COLUMN IF NOT EXISTS utm_campaign TEXT,
    ADD COLUMN IF NOT EXISTS utm_term TEXT,
    ADD COLUMN IF NOT EXISTS utm_content TEXT,
    ADD COLUMN IF NOT EXISTS landing_path TEXT;

ALTER TABLE public.bookings
    ADD COLUMN IF NOT EXISTS referrer TEXT,
    ADD COLUMN IF NOT EXISTS utm_source TEXT,
    ADD COLUMN IF NOT EXISTS utm_medium TEXT,
    ADD COLUMN IF NOT EXISTS utm_campaign TEXT,
    ADD COLUMN IF NOT EXISTS utm_term TEXT,
    ADD COLUMN IF NOT EXISTS utm_content TEXT,
    ADD COLUMN IF NOT EXISTS landing_path TEXT;

ALTER TABLE public.intake_briefs DROP CONSTRAINT IF EXISTS intake_briefs_attribution_len;
ALTER TABLE public.intake_briefs ADD CONSTRAINT intake_briefs_attribution_len CHECK (
    coalesce(char_length(referrer), 0) <= 1024
    AND coalesce(char_length(utm_source), 0) <= 256
    AND coalesce(char_length(utm_medium), 0) <= 256
    AND coalesce(char_length(utm_campaign), 0) <= 256
    AND coalesce(char_length(utm_term), 0) <= 256
    AND coalesce(char_length(utm_content), 0) <= 256
    AND coalesce(char_length(landing_path), 0) <= 512
);

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_attribution_len;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_attribution_len CHECK (
    coalesce(char_length(referrer), 0) <= 1024
    AND coalesce(char_length(utm_source), 0) <= 256
    AND coalesce(char_length(utm_medium), 0) <= 256
    AND coalesce(char_length(utm_campaign), 0) <= 256
    AND coalesce(char_length(utm_term), 0) <= 256
    AND coalesce(char_length(utm_content), 0) <= 256
    AND coalesce(char_length(landing_path), 0) <= 512
);

NOTIFY pgrst, 'reload schema';
