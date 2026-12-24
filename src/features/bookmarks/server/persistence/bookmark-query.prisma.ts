import { type z } from 'zod'
import { type GetReportBookmarksSchema } from '@/features/bookmarks/shared/bookmark.schemas'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus, Prisma } from '@orm'

export type BookmarkListInput = z.output<typeof GetReportBookmarksSchema>

export function bookmarkedReportWhere(hiddenUserIds: string[]) {
  return {
    status: ApprovalStatus.APPROVED,
    ...NOT_DELETED,
    game: { status: ApprovalStatus.APPROVED },
    ...hiddenAuthorsWhere(hiddenUserIds),
  }
}

function reportFilters(input: BookmarkListInput, hiddenUserIds: string[]) {
  const visible = bookmarkedReportWhere(hiddenUserIds)
  const game: Prisma.GameWhereInput = {
    ...visible.game,
    ...(input.search
      ? { title: { contains: input.search, mode: Prisma.QueryMode.insensitive } }
      : {}),
    ...(input.systemIds.length ? { systemId: { in: input.systemIds } } : {}),
  }
  return {
    ...visible,
    game,
    emulatorId: input.emulatorIds.length ? { in: input.emulatorIds } : undefined,
    performanceId: input.performanceIds.length ? { in: input.performanceIds } : undefined,
  }
}

export function handheldBookmarksWhere(
  input: BookmarkListInput,
  hiddenUserIds: string[],
): Prisma.ListingBookmarkWhereInput {
  return {
    userId: input.userId,
    listing: {
      ...reportFilters(input, hiddenUserIds),
      ...(input.deviceIds.length ? { deviceId: { in: input.deviceIds } } : {}),
      ...(input.socIds.length ? { device: { socId: { in: input.socIds } } } : {}),
    },
  }
}

export function pcBookmarksWhere(
  input: BookmarkListInput,
  hiddenUserIds: string[],
): Prisma.PcListingBookmarkWhereInput {
  return {
    userId: input.userId,
    pcListing: {
      ...reportFilters(input, hiddenUserIds),
      ...(input.cpuIds.length ? { cpuId: { in: input.cpuIds } } : {}),
      ...(input.gpuIds.length ? { gpuId: { in: input.gpuIds } } : {}),
      ...(input.memoryMin !== null || input.memoryMax !== null
        ? { memorySize: { gte: input.memoryMin ?? undefined, lte: input.memoryMax ?? undefined } }
        : {}),
    },
  }
}

export function bookmarkOrder(input: BookmarkListInput) {
  const direction = input.sortDirection
  switch (input.sortField) {
    case 'savedAt':
      return { savedAt: direction }
    case 'title':
      return { report: { game: { title: direction } } }
    case 'performance':
      return { report: { performance: { rank: direction } } }
    case 'successRate':
      return { report: { successRate: direction } }
  }
}
