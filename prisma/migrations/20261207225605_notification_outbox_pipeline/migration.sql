-- Hand-edited after `prisma migrate diff`: one transaction, plus the backfill of
-- notifications.last_event_at from createdAt. Generated statements are unchanged.
BEGIN;

-- CreateEnum
CREATE TYPE "notification_event_type" AS ENUM ('LISTING_COMMENTED', 'COMMENT_REPLIED', 'LISTING_VOTED', 'COMMENT_VOTED', 'LISTING_APPROVED', 'LISTING_REJECTED', 'LISTING_DEVELOPER_VERIFIED', 'ABUSE_REPORT_CREATED', 'ABUSE_REPORT_RESOLVED', 'USER_ROLE_CHANGED', 'USER_BANNED', 'USER_UNBANNED', 'GAME_SUBMISSION_REVIEWED', 'RELEASE_PUBLISHED', 'ANNOUNCEMENT');

-- CreateEnum
CREATE TYPE "notification_subject_type" AS ENUM ('LISTING', 'PC_LISTING', 'COMMENT', 'PC_COMMENT', 'GAME', 'USER', 'RELEASE');

-- CreateEnum
CREATE TYPE "notification_event_status" AS ENUM ('PENDING', 'PROCESSING', 'DONE', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "notification_type" ADD VALUE 'LISTING_DEVELOPER_VERIFIED';
ALTER TYPE "notification_type" ADD VALUE 'GAME_SUBMISSION_REVIEWED';

-- DropForeignKey
ALTER TABLE "notification_events" DROP CONSTRAINT "notification_events_triggeredBy_fkey";

-- DropIndex
DROP INDEX "game_follows_gameId_idx";

-- DropIndex
DROP INDEX "notification_events_entityType_entityId_idx";

-- DropIndex
DROP INDEX "notification_events_eventType_createdAt_idx";

-- DropIndex
DROP INDEX "notifications_type_createdAt_idx";

-- DropIndex
DROP INDEX "notifications_userId_createdAt_idx";

-- AlterTable
ALTER TABLE "notification_events" DROP COLUMN "entityId",
DROP COLUMN "entityType",
DROP COLUMN "eventType",
DROP COLUMN "payload",
DROP COLUMN "triggeredBy",
ADD COLUMN     "actor_id" TEXT,
ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "available_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "last_error" TEXT,
ADD COLUMN     "locked_until" TIMESTAMP(3),
ADD COLUMN     "params" JSONB NOT NULL,
ADD COLUMN     "recipient_count" INTEGER,
ADD COLUMN     "status" "notification_event_status" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "subject_id" TEXT,
ADD COLUMN     "subject_type" "notification_subject_type",
ADD COLUMN     "type" "notification_event_type" NOT NULL;

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "event_count" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "event_id" TEXT,
ADD COLUMN     "group_key" TEXT,
ADD COLUMN     "last_event_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "open_group_key" TEXT,
ADD COLUMN     "params" JSONB,
ALTER COLUMN "title" DROP NOT NULL,
ALTER COLUMN "message" DROP NOT NULL;

-- Existing rows predate grouping: their last event is their creation.
UPDATE "notifications" SET "last_event_at" = "createdAt";

-- CreateTable
CREATE TABLE "notification_actors" (
    "notification_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_actors_pkey" PRIMARY KEY ("notification_id","user_id")
);

-- CreateTable
CREATE TABLE "notification_deliveries" (
    "event_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("event_id","user_id")
);

-- CreateIndex
CREATE INDEX "notification_actors_user_id_idx" ON "notification_actors"("user_id");

-- CreateIndex
CREATE INDEX "user_device_preference_device_id_user_id_idx" ON "UserDevicePreference"("deviceId", "userId");

-- CreateIndex
CREATE INDEX "game_follows_game_id_user_id_idx" ON "game_follows"("gameId", "userId");

-- CreateIndex
CREATE INDEX "notification_events_status_available_at_idx" ON "notification_events"("status", "available_at");

-- CreateIndex
CREATE INDEX "notification_events_processed_at_idx" ON "notification_events"("processedAt");

-- CreateIndex
CREATE INDEX "notification_events_actor_id_idx" ON "notification_events"("actor_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_last_event_at_idx" ON "notifications"("userId", "last_event_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_event_id_idx" ON "notifications"("event_id");

-- CreateIndex
CREATE INDEX "notifications_read_last_event_at_idx" ON "notifications"("last_event_at") WHERE ("isRead" = true);

-- CreateIndex
CREATE UNIQUE INDEX "notifications_user_id_open_group_key_key" ON "notifications"("userId", "open_group_key");

-- CreateIndex
CREATE INDEX "user_soc_preferences_soc_id_user_id_idx" ON "user_soc_preferences"("socId", "userId");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "notification_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_actors" ADD CONSTRAINT "notification_actors_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_actors" ADD CONSTRAINT "notification_actors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_events" ADD CONSTRAINT "notification_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "notification_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
