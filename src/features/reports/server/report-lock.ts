import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { Prisma } from '@orm/client'

const REPORT_TABLES: Record<ListingType, Prisma.Sql> = {
  handheld: Prisma.sql`"Listing"`,
  pc: Prisma.sql`"pc_listings"`,
}

/** Holds back a moderator's decision until the caller's transaction ends. */
export async function lockReport(
  prisma: PrismaRepositoryClient,
  reportType: ListingType,
  id: string,
): Promise<void> {
  await prisma.$queryRaw(
    Prisma.sql`SELECT "id" FROM ${REPORT_TABLES[reportType]} WHERE "id" = ${id} FOR UPDATE`,
  )
}
