SET LOCAL lock_timeout = '2s';

LOCK TABLE "user_settings", "User" IN ACCESS EXCLUSIVE MODE;

INSERT INTO "user_settings" (
    "id", "userId",
    "defaultToUserDevices", "defaultToUserSocs",
    "notifyOnNewListings", "showNsfw", "lastUsedDeviceId",
    "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid(), account."id",
    account."defaultToUserDevices", account."defaultToUserSocs",
    account."notifyOnNewListings", account."showNsfw", account."lastUsedDeviceId",
    CURRENT_TIMESTAMP AT TIME ZONE 'UTC', CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
FROM "User" AS account
WHERE NOT EXISTS (
    SELECT 1 FROM "user_settings" AS settings WHERE settings."userId" = account."id"
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "User" WHERE "lastUsedDeviceId" IS NOT NULL)
    OR EXISTS (SELECT 1 FROM "user_settings" WHERE "lastUsedDeviceId" IS NOT NULL)
  THEN
    RAISE EXCEPTION 'lastUsedDeviceId holds data; nothing was dropped';
  END IF;
END
$$;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "defaultToUserDevices",
DROP COLUMN "defaultToUserSocs",
DROP COLUMN "lastUsedDeviceId",
DROP COLUMN "notifyOnNewListings",
DROP COLUMN "showNsfw";

-- AlterTable
ALTER TABLE "user_settings" DROP COLUMN "lastUsedDeviceId",
DROP COLUMN "notifyOnNewListings";
