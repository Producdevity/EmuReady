import { type UserFlagQuery } from '@/features/users/flag/shared/user-flag.schemas'
import { escapeLikePattern } from '@/server/utils/query-builders'
import { Prisma, ReportStatus } from '@orm'

export const OPEN_USER_FLAGS = {
  status: { in: [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW] },
} satisfies Prisma.UserFlagWhereInput

export const FLAG_ID_SELECT = { id: true } satisfies Prisma.UserFlagSelect
export const FLAG_STATUS_SELECT = { id: true, status: true } satisfies Prisma.UserFlagSelect
const namedUser = { select: { id: true, name: true } } satisfies Prisma.UserDefaultArgs

export const USER_FLAG_SELECT = {
  ...FLAG_STATUS_SELECT,
  user: namedUser,
  reportedBy: namedUser,
  reason: true,
  description: true,
  reviewedBy: namedUser,
  reviewedAt: true,
  reviewNotes: true,
  createdAt: true,
} satisfies Prisma.UserFlagSelect

export const NEWEST_FLAGS = [
  { createdAt: Prisma.SortOrder.desc },
  { id: Prisma.SortOrder.desc },
] satisfies Prisma.UserFlagOrderByWithRelationInput[]

export function userFlagWhere(query: UserFlagQuery): Prisma.UserFlagWhereInput {
  if (!query.search) return { status: query.status }
  const name = { contains: escapeLikePattern(query.search), mode: Prisma.QueryMode.insensitive }
  return {
    status: query.status,
    OR: [{ user: { name } }, { reportedBy: { name } }],
  }
}
