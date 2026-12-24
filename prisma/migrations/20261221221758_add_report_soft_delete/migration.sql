-- CreateEnum
CREATE TYPE "report_deletion_reason" AS ENUM ('DUPLICATE', 'SPAM', 'WRONG_GAME_OR_HARDWARE', 'BREAKS_RULES', 'AUTHOR_REQUEST', 'OTHER');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "audit_action" ADD VALUE 'RESTORE';
ALTER TYPE "audit_action" ADD VALUE 'ERASE';

-- AlterEnum
ALTER TYPE "notification_event_type" ADD VALUE 'LISTING_DELETED';

-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'LISTING_DELETED';

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "deleted_by_id" TEXT,
ADD COLUMN     "deletion_note" TEXT,
ADD COLUMN     "deletion_reason" "report_deletion_reason";

-- AlterTable
ALTER TABLE "pc_listings" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "deleted_by_id" TEXT,
ADD COLUMN     "deletion_note" TEXT,
ADD COLUMN     "deletion_reason" "report_deletion_reason";

-- CreateIndex
CREATE INDEX "Listing_deleted_at_idx" ON "Listing"("deleted_at");

-- CreateIndex
CREATE INDEX "Listing_deleted_by_id_idx" ON "Listing"("deleted_by_id");

-- CreateIndex
CREATE INDEX "pc_listings_deleted_at_idx" ON "pc_listings"("deleted_at");

-- CreateIndex
CREATE INDEX "pc_listings_deleted_by_id_idx" ON "pc_listings"("deleted_by_id");

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pc_listings" ADD CONSTRAINT "pc_listings_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Admins may erase deleted content for good.
INSERT INTO "permissions" ("id", "key", "label", "description", "category", "isSystem", "updatedAt")
VALUES (
  gen_random_uuid()::text,
  'erase_deleted_content',
  'Erase Deleted Content',
  'Can permanently erase content that was already deleted',
  'MODERATION',
  true,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role", "permissionId")
SELECT gen_random_uuid()::text, r.role, p."id"
FROM "permissions" p
CROSS JOIN (VALUES ('ADMIN'::"Role"), ('SUPER_ADMIN'::"Role")) AS r(role)
WHERE p."key" = 'erase_deleted_content'
ON CONFLICT ("role", "permissionId") DO NOTHING;
