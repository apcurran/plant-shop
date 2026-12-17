-- 001: enforce one account per email.
--
-- Lowercases and trims existing emails, then adds NOT NULL and UNIQUE on
-- app_user.email. Runs in one transaction: if any step fails (duplicate or
-- NULL emails), nothing is changed.
--
-- Run with:
--   psql "$DATABASE_URL" -X -f db/migrations/001-unique-user-email.sql
--   dokku postgres:connect <service> < db/migrations/001-unique-user-email.sql

-- Stop at the first error and exit non-zero, so a failed run never looks
-- successful.
\set ON_ERROR_STOP on

BEGIN;

UPDATE app_user
SET email = LOWER(TRIM(email))
WHERE email <> LOWER(TRIM(email));

ALTER TABLE app_user
    ALTER COLUMN email SET NOT NULL,
    ADD CONSTRAINT app_user_email_key UNIQUE (email);

COMMIT;
