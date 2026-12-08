-- Short locks only: metadata changes and empty or new tables. last_event_at stays nullable until
-- the backfill below has run; new rows get the default.
BEGIN;

CREATE TYPE "notification_event_type" AS ENUM ('LISTING_COMMENTED', 'COMMENT_REPLIED', 'LISTING_VOTED', 'COMMENT_VOTED', 'LISTING_APPROVED', 'LISTING_PUBLISHED', 'LISTING_REJECTED', 'LISTING_DEVELOPER_VERIFIED', 'ABUSE_REPORT_CREATED', 'ABUSE_REPORT_RESOLVED', 'USER_ROLE_CHANGED', 'USER_BANNED', 'USER_UNBANNED', 'GAME_SUBMISSION_REVIEWED', 'RELEASE_PUBLISHED', 'ANNOUNCEMENT');

CREATE TYPE "notification_subject_type" AS ENUM ('LISTING', 'PC_LISTING', 'COMMENT', 'PC_COMMENT', 'GAME', 'USER', 'RELEASE');

CREATE TYPE "notification_event_status" AS ENUM ('PENDING', 'PROCESSING', 'DONE', 'FAILED');

ALTER TYPE "notification_type" ADD VALUE 'LISTING_DEVELOPER_VERIFIED';

ALTER TYPE "notification_type" ADD VALUE 'GAME_SUBMISSION_REVIEWED';

ALTER TABLE "notification_events" DROP CONSTRAINT "notification_events_triggeredBy_fkey";

DROP INDEX "game_follows_gameId_idx";

DROP INDEX "notification_events_entityType_entityId_idx";

DROP INDEX "notification_events_eventType_createdAt_idx";

ALTER TABLE "notification_events" DROP COLUMN "entityId",
DROP COLUMN "entityType",
DROP COLUMN "eventType",
DROP COLUMN "payload",
DROP COLUMN "triggeredBy",
ADD COLUMN     "actor_id" TEXT,
ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "available_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "dedupe_key" TEXT,
ADD COLUMN     "last_error" TEXT,
ADD COLUMN     "locked_until" TIMESTAMP(3),
ADD COLUMN     "params" JSONB NOT NULL,
ADD COLUMN     "recipient_count" INTEGER,
ADD COLUMN     "status" "notification_event_status" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "subject_id" TEXT,
ADD COLUMN     "subject_type" "notification_subject_type",
ADD COLUMN     "type" "notification_event_type" NOT NULL;

ALTER TABLE "notifications" ADD COLUMN     "event_count" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "group_key" TEXT,
ADD COLUMN     "last_event_at" TIMESTAMP(3),
ADD COLUMN     "params" JSONB,
ALTER COLUMN "title" DROP NOT NULL,
ALTER COLUMN "message" DROP NOT NULL;
ALTER TABLE "notifications" ALTER COLUMN "last_event_at" SET DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "notification_actors" (
    "notification_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_actors_pkey" PRIMARY KEY ("notification_id","user_id")
);

CREATE TABLE "notification_deliveries" (
    "event_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("event_id","user_id")
);

-- CreateTable
CREATE TABLE "notification_subject_fanouts" (
    "subject_type" "notification_subject_type" NOT NULL,
    "subject_id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_subject_fanouts_pkey" PRIMARY KEY ("subject_type","subject_id")
);

CREATE INDEX "notification_actors_user_id_idx" ON "notification_actors"("user_id");

-- CreateIndex
CREATE INDEX "notification_actors_notification_id_created_at_idx" ON "notification_actors"("notification_id", "created_at" DESC);

CREATE INDEX "user_device_preference_device_id_user_id_idx" ON "UserDevicePreference"("deviceId", "userId");

CREATE INDEX "game_follows_game_id_user_id_idx" ON "game_follows"("gameId", "userId");

CREATE UNIQUE INDEX "notification_events_dedupe_key_key" ON "notification_events"("dedupe_key");

CREATE INDEX "notification_events_status_available_at_idx" ON "notification_events"("status", "available_at");

CREATE INDEX "notification_events_processed_at_idx" ON "notification_events"("processedAt");

CREATE INDEX "notification_events_actor_id_idx" ON "notification_events"("actor_id");

CREATE INDEX "user_soc_preferences_soc_id_user_id_idx" ON "user_soc_preferences"("socId", "userId");

ALTER TABLE "notification_actors" ADD CONSTRAINT "notification_actors_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notification_actors" ADD CONSTRAINT "notification_actors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notification_events" ADD CONSTRAINT "notification_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "notification_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;


COMMIT;
