import { type z } from 'zod'
import { type GetReportBookmarksSchema } from '@/features/bookmarks/shared/bookmark.schemas'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { buildShadowBanFilter } from '@/server/utils/query-builders'
import { hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus, Prisma, type Role } from '@orm'

export type BookmarkListInput = z.output<typeof GetReportBookmarksSchema>

export interface BookmarkViewer {
  id?: string
  role?: Role
  /** The people who blocked the viewer or whom the viewer blocked. */
  hiddenUserIds: string[]
}

/** The saved reports that the viewer can also open. */
export function bookmarkedReportWhere(viewer: BookmarkViewer) {
  const author = buildShadowBanFilter(viewer.role, viewer.id)
  return {
    status: ApprovalStatus.APPROVED,
    ...NOT_DELETED,
    game: { status: ApprovalStatus.APPROVED },
    ...hiddenAuthorsWhere(viewer.hiddenUserIds),
    ...(author ? { OR: [{ authorId: null }, { author }] } : {}),
  }
}

function reportFilters(input: BookmarkListInput, viewer: BookmarkViewer) {
  const visible = bookmarkedReportWhere(viewer)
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
  viewer: BookmarkViewer,
): Prisma.ListingBookmarkWhereInput {
  return {
    userId: input.userId,
    listing: {
      ...reportFilters(input, viewer),
      ...(input.deviceIds.length ? { deviceId: { in: input.deviceIds } } : {}),
      ...(input.socIds.length ? { device: { socId: { in: input.socIds } } } : {}),
    },
  }
}

export function pcBookmarksWhere(
  input: BookmarkListInput,
  viewer: BookmarkViewer,
): Prisma.PcListingBookmarkWhereInput {
  return {
    userId: input.userId,
    pcListing: {
      ...reportFilters(input, viewer),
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
