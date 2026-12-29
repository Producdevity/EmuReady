import { type z } from 'zod'
import { type GetVerifiedDevelopersSchema } from '@/schemas/verifiedDeveloper'
import { Prisma } from '@orm/client'

const VERIFIED_DEVELOPER_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  profileImage: true,
  role: true,
} satisfies Prisma.UserSelect

export const VERIFIED_EMULATOR_SELECT = {
  id: true,
  name: true,
  logo: true,
} satisfies Prisma.EmulatorSelect

const VERIFIED_DEVELOPER_SCALARS = {
  id: true,
  userId: true,
  emulatorId: true,
  verifiedAt: true,
  verifiedBy: true,
  notes: true,
} satisfies Prisma.VerifiedDeveloperSelect

export const CREATED_VERIFIED_DEVELOPER_SELECT = {
  ...VERIFIED_DEVELOPER_SCALARS,
  user: { select: VERIFIED_DEVELOPER_USER_SELECT },
  emulator: { select: VERIFIED_EMULATOR_SELECT },
} satisfies Prisma.VerifiedDeveloperSelect

export const VERIFIED_DEVELOPER_SELECT = {
  ...CREATED_VERIFIED_DEVELOPER_SELECT,
  verifier: { select: { id: true, name: true, email: true } },
} satisfies Prisma.VerifiedDeveloperSelect

export const VERIFIED_DEVELOPER_SUBJECT_SELECT = {
  id: true,
  userId: true,
  emulatorId: true,
  user: { select: { id: true, name: true, email: true, role: true } },
  emulator: { select: { name: true } },
} satisfies Prisma.VerifiedDeveloperSelect

export const DEVELOPER_CANDIDATE_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect

export const VERIFIED_PAIR_SELECT = {
  userId: true,
  emulatorId: true,
} satisfies Prisma.VerifiedDeveloperSelect

export interface VerifiedDeveloperFilters {
  emulatorId?: string | null
  userId?: string | null
  search?: string | null
}

export function verifiedDeveloperWhere(
  filters: VerifiedDeveloperFilters,
): Prisma.VerifiedDeveloperWhereInput {
  const search = filters.search?.trim()
  const mode = Prisma.QueryMode.insensitive
  return {
    ...(filters.emulatorId && { emulatorId: filters.emulatorId }),
    ...(filters.userId && { userId: filters.userId }),
    ...(search && {
      OR: [
        {
          user: {
            OR: [{ name: { contains: search, mode } }, { email: { contains: search, mode } }],
          },
        },
        { emulator: { name: { contains: search, mode } } },
        { notes: { contains: search, mode } },
      ],
    }),
  }
}

export type VerifiedDeveloperSort = Pick<
  z.output<typeof GetVerifiedDevelopersSchema>,
  'sortField' | 'sortDirection'
>

export function verifiedDeveloperOrderBy(
  sort: VerifiedDeveloperSort,
): Prisma.VerifiedDeveloperOrderByWithRelationInput[] {
  const { sortDirection } = sort
  const orderBy: Record<
    VerifiedDeveloperSort['sortField'],
    Prisma.VerifiedDeveloperOrderByWithRelationInput
  > = {
    verifiedAt: { verifiedAt: sortDirection },
    'user.name': { user: { name: sortDirection } },
    'emulator.name': { emulator: { name: sortDirection } },
  }
  return [orderBy[sort.sortField], { id: Prisma.SortOrder.desc }]
}

export const VERIFIED_DEVELOPER_ORDER = [
  { verifiedAt: Prisma.SortOrder.desc },
  { id: Prisma.SortOrder.desc },
] satisfies Prisma.VerifiedDeveloperOrderByWithRelationInput[]
