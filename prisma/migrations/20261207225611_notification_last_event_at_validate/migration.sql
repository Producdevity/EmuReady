-- Scans without blocking reads or writes.
BEGIN;
ALTER TABLE "notifications" VALIDATE CONSTRAINT "notifications_last_event_at_not_null";
COMMIT;
