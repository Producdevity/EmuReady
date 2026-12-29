import {
  publicHandheldReportsWhere,
  publicPcReportsWhere,
} from '@/features/reports/server/report-list-where'
import { type ListingType } from '@/schemas/common'
import { Prisma } from '@orm'
import { USER_PUBLIC_IDENTITY_SELECT } from './user.prisma'

const systems = {
  select: { id: true, name: true, key: true },
} satisfies Prisma.EmulatorInclude['systems']

export function publicEmulatorCounts(showNsfw?: boolean) {
  return {
    listings: { where: publicHandheldReportsWhere(showNsfw) },
    pcListings: { where: publicPcReportsWhere({ showNsfw }) },
  }
}
export function emulatorReportsWhere(
  type: ListingType | undefined,
  counts: ReturnType<typeof publicEmulatorCounts>,
): Prisma.EmulatorWhereInput {
  if (type === 'pc') return { pcListings: { some: counts.pcListings.where } }
  if (type === 'handheld') return { listings: { some: counts.listings.where } }
  return {}
}

export function emulatorListInclude(counts: ReturnType<typeof publicEmulatorCounts>) {
  return {
    systems,
    verifiedDevelopers: {
      select: {
        id: true,
        userId: true,
        emulatorId: true,
        verifiedAt: true,
        user: { select: USER_PUBLIC_IDENTITY_SELECT },
      },
    },
    _count: { select: { ...counts, systems: true } },
  } satisfies Prisma.EmulatorInclude
}

export function emulatorDetailInclude(showNsfw?: boolean) {
  const publicList = emulatorListInclude(publicEmulatorCounts(showNsfw))
  return {
    ...publicList,
    customFieldDefinitions: { orderBy: { displayOrder: Prisma.SortOrder.asc } },
    _count: { select: { ...publicList._count.select, customFieldDefinitions: true } },
  } satisfies Prisma.EmulatorInclude
}
export function mobileEmulatorInclude(showNsfw?: boolean) {
  return {
    systems,
    _count: { select: publicEmulatorCounts(showNsfw) },
  } satisfies Prisma.EmulatorInclude
}
export const EMULATOR_DELETION_COUNTS = {
  _count: { select: { listings: true, pcListings: true } },
} satisfies Prisma.EmulatorInclude

export const TRENDING_EMULATOR_SELECT = {
  id: true,
  name: true,
  logo: true,
  description: true,
  systems: { select: { name: true } },
  _count: { select: publicEmulatorCounts() },
} satisfies Prisma.EmulatorSelect
