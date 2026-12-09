-- AlterEnum
BEGIN;
CREATE TYPE "relationship_status_new" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');
ALTER TABLE "public"."user_relationships" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "user_relationships" ALTER COLUMN "status" TYPE "relationship_status_new" USING ("status"::text::"relationship_status_new");
ALTER TYPE "relationship_status" RENAME TO "relationship_status_old";
ALTER TYPE "relationship_status_new" RENAME TO "relationship_status";
DROP TYPE "public"."relationship_status_old";
ALTER TABLE "user_relationships" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

