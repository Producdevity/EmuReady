import { buildSearchFilter } from '@/server/utils/query-builders'
import { ApprovalStatus, Prisma } from '@orm'

export const GAME_MODERATION_SELECT = {
  id: true,
  title: true,
  systemId: true,
  status: true,
  submittedBy: true,
} satisfies Prisma.GameSelect

export type GameModerationRecord = Prisma.GameGetPayload<{
  select: typeof GAME_MODERATION_SELECT
}>

export const GAME_REVIEW_QUEUE_SELECT = {
  id: true,
  title: true,
  imageUrl: true,
  isErotic: true,
  status: true,
  submittedAt: true,
  system: { select: { id: true, name: true } },
  submitter: { select: { id: true, name: true } },
} satisfies Prisma.GameSelect

export const GAME_REVIEW_QUEUE_ORDER = {
  submittedAt: Prisma.SortOrder.desc,
} satisfies Prisma.GameOrderByWithRelationInput

export function gameReviewQueueWhere(search: string | undefined): Prisma.GameWhereInput {
  const searchConditions = buildSearchFilter(search, ['title', 'system.name'])
  return {
    status: ApprovalStatus.PENDING,
    ...(searchConditions && { OR: searchConditions }),
  }
}
