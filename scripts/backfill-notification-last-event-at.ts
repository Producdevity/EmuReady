/**
 * Data migration: copy createdAt into lastEventAt for notifications written before the outbox
 * pipeline (EMU-86 phase 1). The inbox sorts on lastEventAt; until this runs, legacy rows sort
 * after every new row. Safe to run more than once.
 *
 * Usage (after `pnpm db:migrate:deploy`):
 *   ./scripts/db-cmd.sh pnpm exec tsx scripts/backfill-notification-last-event-at.ts
 */

import { config } from 'dotenv'
import { createPrismaClient } from '@/server/prisma-client'

config({ path: '.env.local' })

const BATCH_SIZE = 5000
const prisma = createPrismaClient()

async function backfill() {
  let total = 0
  for (;;) {
    const updated = await prisma.$executeRaw`
      UPDATE notifications
      SET "lastEventAt" = "createdAt"
      WHERE id IN (
        SELECT id FROM notifications WHERE "lastEventAt" IS NULL LIMIT ${BATCH_SIZE}
      )
    `
    if (updated === 0) break
    total += updated
    console.log(`Backfilled ${total} notifications`)
  }
  console.log(`Done. ${total} notifications backfilled.`)
}

backfill()
  .catch((error: unknown) => {
    console.error('Backfill failed', error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
