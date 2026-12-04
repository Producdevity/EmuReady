-- Hand-edited after `prisma migrate diff`: one transaction, plus the move of BLOCKED
-- relationships into user_blocks. Generated statements are unchanged.
BEGIN;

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

-- Move blocks stored as BLOCKED relationships (sender blocked receiver). One statement,
-- so a row is deleted only if it was copied.
WITH moved AS (
    DELETE FROM "user_relationships"
    WHERE "status" = 'BLOCKED'
    RETURNING "id", "senderId", "receiverId", "createdAt"
)
INSERT INTO "user_blocks" ("id", "blockerId", "blockedId", "createdAt")
SELECT "id", "senderId", "receiverId", "createdAt" FROM moved;

COMMIT;
