BEGIN;

SET LOCAL lock_timeout = '2s';

ALTER TABLE "User" DROP COLUMN "defaultToUserDevices",
DROP COLUMN "defaultToUserSocs",
DROP COLUMN "lastUsedDeviceId",
DROP COLUMN "notifyOnNewListings",
DROP COLUMN "showNsfw";

ALTER TABLE "user_settings" DROP COLUMN "lastUsedDeviceId",
DROP COLUMN "notifyOnNewListings";

COMMIT;
