/*
  Warnings:

  - The values [BLOCKED] on the enum `relationship_status` will be removed. If these variants are still used in the database, this will fail.

  Hand-edited after `prisma migrate dev --create-only`: the user_blocks table is
  created first so existing BLOCKED relationships can be copied into it and
  removed before the enum value is dropped. Generated statements are unchanged.
*/
-- CreateTable
CREATE TABLE "user_blocks" (
    "id" TEXT NOT NULL,
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_blocks_blockedId_idx" ON "user_blocks"("blockedId");

-- CreateIndex
CREATE UNIQUE INDEX "user_blocks_blockerId_blockedId_key" ON "user_blocks"("blockerId", "blockedId");

-- AddForeignKey
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill blocks stored as BLOCKED relationships (sender blocked receiver)
INSERT INTO "user_blocks" ("id", "blockerId", "blockedId", "createdAt")
SELECT "id", "senderId", "receiverId", "createdAt"
FROM "user_relationships"
WHERE "status" = 'BLOCKED'
ON CONFLICT DO NOTHING;

DELETE FROM "user_relationships" WHERE "status" = 'BLOCKED';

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
