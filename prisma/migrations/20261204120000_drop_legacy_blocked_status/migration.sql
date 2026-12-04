-- Hand-edited after `prisma migrate diff`: the copy and delete of legacy BLOCKED
-- relationships run first, inside the generated transaction. Generated statements are unchanged.

-- AlterEnum
BEGIN;

-- Blocks written by the previous release after the user_blocks copy, then the legacy rows.
INSERT INTO "user_blocks" ("id", "blockerId", "blockedId", "createdAt")
SELECT "id", "senderId", "receiverId", "createdAt" FROM "user_relationships"
WHERE "status" = 'BLOCKED'
ON CONFLICT DO NOTHING;

DELETE FROM "user_relationships" WHERE "status" = 'BLOCKED';

CREATE TYPE "relationship_status_new" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');
ALTER TABLE "public"."user_relationships" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "user_relationships" ALTER COLUMN "status" TYPE "relationship_status_new" USING ("status"::text::"relationship_status_new");
ALTER TYPE "relationship_status" RENAME TO "relationship_status_old";
ALTER TYPE "relationship_status_new" RENAME TO "relationship_status";
DROP TYPE "public"."relationship_status_old";
ALTER TABLE "user_relationships" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;
