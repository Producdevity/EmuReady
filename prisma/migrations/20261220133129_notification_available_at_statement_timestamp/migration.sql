-- AlterTable
ALTER TABLE "notification_events" ALTER COLUMN "available_at" SET DEFAULT statement_timestamp();
