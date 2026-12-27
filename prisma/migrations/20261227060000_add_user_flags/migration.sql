-- CreateEnum
CREATE TYPE "user_flag_reason" AS ENUM ('SPAM', 'INAPPROPRIATE_PROFILE', 'HARASSMENT', 'IMPERSONATION', 'OTHER');

-- CreateTable
CREATE TABLE "user_flags" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "reported_by_id" TEXT NOT NULL,
    "reason" "user_flag_reason" NOT NULL,
    "description" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "review_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_flags_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_flags_status_created_at_id_idx" ON "user_flags"("status", "created_at", "id");

-- CreateIndex
CREATE INDEX "user_flags_created_at_id_idx" ON "user_flags"("created_at", "id");

-- CreateIndex
CREATE INDEX "user_flags_reported_by_id_idx" ON "user_flags"("reported_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_flags_open_pair_key" ON "user_flags"("reported_by_id", "user_id") WHERE (status = ANY (ARRAY['PENDING'::"ReportStatus", 'UNDER_REVIEW'::"ReportStatus"]));

-- AddForeignKey
ALTER TABLE "user_flags" ADD CONSTRAINT "user_flags_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_flags" ADD CONSTRAINT "user_flags_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_flags" ADD CONSTRAINT "user_flags_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

