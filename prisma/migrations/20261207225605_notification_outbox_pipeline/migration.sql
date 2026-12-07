-- CreateEnum
CREATE TYPE "notification_event_type" AS ENUM ('LISTING_COMMENTED', 'COMMENT_REPLIED', 'LISTING_VOTED', 'COMMENT_VOTED', 'LISTING_APPROVED', 'LISTING_REJECTED', 'LISTING_DEVELOPER_VERIFIED', 'ABUSE_REPORT_RESOLVED', 'USER_ROLE_CHANGED', 'USER_BANNED', 'USER_UNBANNED', 'GAME_SUBMISSION_REVIEWED', 'RELEASE_PUBLISHED', 'ANNOUNCEMENT');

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
DROP INDEX "notifications_userId_createdAt_idx";

-- DropIndex
DROP INDEX "notifications_type_createdAt_idx";

-- DropIndex
DROP INDEX "notification_events_eventType_createdAt_idx";

-- DropIndex
DROP INDEX "notification_events_entityType_entityId_idx";

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "actorIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "eventId" TEXT,
ADD COLUMN     "groupKey" TEXT,
ADD COLUMN     "lastActorId" TEXT,
ADD COLUMN     "lastEventAt" TIMESTAMP(3),
ADD COLUMN     "openGroupKey" TEXT,
ADD COLUMN     "params" JSONB,
ALTER COLUMN "title" DROP NOT NULL,
ALTER COLUMN "message" DROP NOT NULL;

-- AlterTable
ALTER TABLE "notification_events" DROP COLUMN "entityId",
DROP COLUMN "entityType",
DROP COLUMN "eventType",
DROP COLUMN "payload",
DROP COLUMN "triggeredBy",
ADD COLUMN     "actorId" TEXT,
ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "lastError" TEXT,
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "params" JSONB NOT NULL,
ADD COLUMN     "recipientCount" INTEGER,
ADD COLUMN     "status" "notification_event_status" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "subjectId" TEXT,
ADD COLUMN     "subjectType" "notification_subject_type",
ADD COLUMN     "type" "notification_event_type" NOT NULL;

-- CreateIndex
CREATE INDEX "UserDevicePreference_deviceId_idx" ON "UserDevicePreference"("deviceId");

-- CreateIndex
CREATE INDEX "user_soc_preferences_socId_idx" ON "user_soc_preferences"("socId");

-- CreateIndex
CREATE INDEX "notifications_userId_lastEventAt_idx" ON "notifications"("userId", "lastEventAt" DESC);

-- CreateIndex
CREATE INDEX "notifications_lastEventAt_idx" ON "notifications"("lastEventAt");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_userId_eventId_key" ON "notifications"("userId", "eventId");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_userId_openGroupKey_key" ON "notifications"("userId", "openGroupKey");

-- CreateIndex
CREATE INDEX "notification_events_status_availableAt_idx" ON "notification_events"("status", "availableAt");

-- CreateIndex
CREATE INDEX "notification_events_subjectType_subjectId_idx" ON "notification_events"("subjectType", "subjectId");

-- CreateIndex
CREATE INDEX "notification_events_processedAt_idx" ON "notification_events"("processedAt");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "notification_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_lastActorId_fkey" FOREIGN KEY ("lastActorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_events" ADD CONSTRAINT "notification_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
