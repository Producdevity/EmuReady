-- The validated check lets SET NOT NULL skip the table scan.
BEGIN;
ALTER TABLE "notifications" ALTER COLUMN "last_event_at" SET NOT NULL;
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_last_event_at_not_null";
DROP INDEX "notifications_type_createdAt_idx";
DROP INDEX "notifications_userId_createdAt_idx";
COMMIT;
