import { Prisma } from '@orm'
import { type ADMIN_REPORT_COUNTS, APPROVED_REPORT_COUNTS } from './report-counts.prisma'
import { USER_PUBLIC_IDENTITY_SELECT } from './user.prisma'

const systems = {
  select: { id: true, name: true, key: true },
} satisfies Prisma.EmulatorInclude['systems']

export function emulatorListInclude(counts: typeof ADMIN_REPORT_COUNTS) {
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

const publicList = emulatorListInclude(APPROVED_REPORT_COUNTS)

export const EMULATOR_DETAIL_INCLUDE = {
  ...publicList,
  customFieldDefinitions: { orderBy: { displayOrder: Prisma.SortOrder.asc } },
  _count: { select: { ...publicList._count.select, customFieldDefinitions: true } },
} satisfies Prisma.EmulatorInclude

export const MOBILE_EMULATOR_INCLUDE = {
  systems,
  _count: { select: APPROVED_REPORT_COUNTS },
} satisfies Prisma.EmulatorInclude

export const EMULATOR_DELETION_COUNTS = {
  _count: { select: { listings: true, pcListings: true } },
} satisfies Prisma.EmulatorInclude

export const TRENDING_EMULATOR_SELECT = {
  id: true,
  name: true,
  logo: true,
  description: true,
  systems: { select: { name: true } },
  _count: { select: APPROVED_REPORT_COUNTS },
} satisfies Prisma.EmulatorSelect
