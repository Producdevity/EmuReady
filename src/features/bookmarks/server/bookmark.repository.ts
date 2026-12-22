import { type z } from 'zod'
import {
  type GetListingBookmarksSchema,
  type GetPcListingBookmarksSchema,
} from '@/features/bookmarks/shared/bookmark.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { bypassesSettingVisibility } from '@/server/policies/setting-visibility.policy'
import { hiddenList, visibleList, hiddenCounts, visibleCounts } from '@/server/repositories/types'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus } from '@orm/client'
import {
  buildListingBookmarkQuery,
  buildPcListingBookmarkQuery,
} from './persistence/bookmark-query.prisma'
import { bookmarkSelects } from './persistence/bookmark.prisma'
import type {
  VisibilityContext,
  VisibilityGatedList,
  VisibilityGatedCounts,
} from '@/server/repositories/types'
import type { Prisma } from '@orm/client'

type ListingBookmarkItem = Prisma.ListingBookmarkGetPayload<{
  select: typeof bookmarkSelects.listingBookmark
}>
type PcListingBookmarkItem = Prisma.PcListingBookmarkGetPayload<{
  select: typeof bookmarkSelects.pcListingBookmark
}>

type BookmarkWriteContext = 'ListingBookmark' | 'PcListingBookmark'

export class BookmarkRepository extends PrismaWriteRepository<BookmarkWriteContext> {
  static readonly selects = bookmarkSelects
  private readonly userBlocks = new UserBlockRepository(this.prisma)

  protected translateWriteError(error: unknown, context: BookmarkWriteContext): never {
    if (error instanceof AppError || error instanceof ResourceError) throw error
    if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
      throw AppError.alreadyExists(context)
    }
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) throw AppError.notFound(context)
    if (isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION)) {
      throw AppError.resourceInUse(context)
    }
    throw AppError.databaseError(context)
  }

  async bookmark(userId: string, listingId: string) {
    return this.executeWrite(async () => {
      const listing = await this.prisma.listing.findUnique({
        where: { id: listingId, ...NOT_DELETED },
        select: { id: true, status: true },
      })

      if (!listing) throw ResourceError.report('handheld').notFound()
      if (listing.status !== ApprovalStatus.APPROVED) {
        throw ResourceError.bookmark.cannotBookmarkNonApproved()
      }

      return this.prisma.listingBookmark.upsert({
        where: { userId_listingId: { userId, listingId } },
        create: { userId, listingId },
        update: {},
        select: { id: true },
      })
    }, 'ListingBookmark')
  }

  async unbookmark(userId: string, listingId: string) {
    return this.executeWrite(
      () =>
        this.prisma.listingBookmark.deleteMany({
          where: { userId, listingId },
        }),
      'ListingBookmark',
    )
  }

  async isBookmarked(userId: string, listingId: string): Promise<boolean> {
    const bookmark = await this.prisma.listingBookmark.findUnique({
      where: { userId_listingId: { userId, listingId } },
      select: { id: true },
    })
    return Boolean(bookmark)
  }

  async getBulkBookmarkStatuses(
    userId: string,
    listingIds: string[],
  ): Promise<Record<string, boolean>> {
    const bookmarks = await this.prisma.listingBookmark.findMany({
      where: { userId, listingId: { in: listingIds } },
      select: { listingId: true },
    })

    const bookmarkSet = new Set(bookmarks.map((b) => b.listingId))
    const statuses: Record<string, boolean> = {}
    for (const id of listingIds) {
      statuses[id] = bookmarkSet.has(id)
    }
    return statuses
  }

  async list(
    input: z.output<typeof GetListingBookmarksSchema>,
    ctx?: VisibilityContext,
  ): Promise<VisibilityGatedList<ListingBookmarkItem>> {
    const isHidden = await this.isBookmarksHidden(input.userId, ctx)
    if (isHidden) return hiddenList()
    const hiddenUserIds = await this.hiddenUserIdsFor(ctx)
    if (hiddenUserIds.includes(input.userId)) return hiddenList()

    const pagination = resolvePagination({ page: input.page, limit: input.limit })
    const { where, orderBy } = buildListingBookmarkQuery(input, hiddenUserIds)

    const [items, total] = await Promise.all([
      this.prisma.listingBookmark.findMany({
        where,
        select: BookmarkRepository.selects.listingBookmark,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.listingBookmark.count({ where }),
    ])

    return visibleList(items, paginationResult(total, pagination))
  }

  async pcBookmark(userId: string, pcListingId: string) {
    return this.executeWrite(async () => {
      const pcListing = await this.prisma.pcListing.findUnique({
        where: { id: pcListingId, ...NOT_DELETED },
        select: { id: true, status: true },
      })

      if (!pcListing) throw ResourceError.report('pc').notFound()
      if (pcListing.status !== ApprovalStatus.APPROVED) {
        throw ResourceError.bookmark.cannotBookmarkNonApproved()
      }

      return this.prisma.pcListingBookmark.upsert({
        where: { userId_pcListingId: { userId, pcListingId } },
        create: { userId, pcListingId },
        update: {},
        select: { id: true },
      })
    }, 'PcListingBookmark')
  }

  async pcUnbookmark(userId: string, pcListingId: string) {
    return this.executeWrite(
      () =>
        this.prisma.pcListingBookmark.deleteMany({
          where: { userId, pcListingId },
        }),
      'PcListingBookmark',
    )
  }

  async isPcBookmarked(userId: string, pcListingId: string): Promise<boolean> {
    const bookmark = await this.prisma.pcListingBookmark.findUnique({
      where: { userId_pcListingId: { userId, pcListingId } },
      select: { id: true },
    })
    return Boolean(bookmark)
  }

  async getBulkPcBookmarkStatuses(
    userId: string,
    pcListingIds: string[],
  ): Promise<Record<string, boolean>> {
    const bookmarks = await this.prisma.pcListingBookmark.findMany({
      where: { userId, pcListingId: { in: pcListingIds } },
      select: { pcListingId: true },
    })

    const bookmarkSet = new Set(bookmarks.map((b) => b.pcListingId))
    const statuses: Record<string, boolean> = {}
    for (const id of pcListingIds) {
      statuses[id] = bookmarkSet.has(id)
    }
    return statuses
  }

  async pcList(
    input: z.output<typeof GetPcListingBookmarksSchema>,
    ctx?: VisibilityContext,
  ): Promise<VisibilityGatedList<PcListingBookmarkItem>> {
    const isHidden = await this.isBookmarksHidden(input.userId, ctx)
    if (isHidden) return hiddenList()
    const hiddenUserIds = await this.hiddenUserIdsFor(ctx)
    if (hiddenUserIds.includes(input.userId)) return hiddenList()

    const pagination = resolvePagination({ page: input.page, limit: input.limit })
    const { where, orderBy } = buildPcListingBookmarkQuery(input, hiddenUserIds)

    const [items, total] = await Promise.all([
      this.prisma.pcListingBookmark.findMany({
        where,
        select: BookmarkRepository.selects.pcListingBookmark,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.pcListingBookmark.count({ where }),
    ])

    return visibleList(items, paginationResult(total, pagination))
  }

  async counts(
    userId: string,
    ctx?: VisibilityContext,
  ): Promise<VisibilityGatedCounts<{ listingBookmarks: number; pcListingBookmarks: number }>> {
    const isHidden = await this.isBookmarksHidden(userId, ctx)
    if (isHidden) return hiddenCounts()
    const hiddenUserIds = await this.hiddenUserIdsFor(ctx)
    if (hiddenUserIds.includes(userId)) return hiddenCounts()
    const hiddenAuthors = hiddenAuthorsWhere(hiddenUserIds)

    const [listingBookmarks, pcListingBookmarks] = await Promise.all([
      this.prisma.listingBookmark.count({
        where: {
          userId,
          listing: {
            status: ApprovalStatus.APPROVED,
            ...NOT_DELETED,
            game: { status: ApprovalStatus.APPROVED },
            ...hiddenAuthors,
          },
        },
      }),
      this.prisma.pcListingBookmark.count({
        where: {
          userId,
          pcListing: {
            status: ApprovalStatus.APPROVED,
            ...NOT_DELETED,
            game: { status: ApprovalStatus.APPROVED },
            ...hiddenAuthors,
          },
        },
      }),
    ])

    return visibleCounts({ listingBookmarks, pcListingBookmarks })
  }

  // Bookmarks are private until the owner opts in.
  private async isBookmarksHidden(userId: string, ctx?: VisibilityContext): Promise<boolean> {
    if (bypassesSettingVisibility(userId, ctx)) return false
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: { select: { bookmarksVisible: true } } },
    })
    return !(user?.settings?.bookmarksVisible ?? false)
  }

  private async hiddenUserIdsFor(ctx?: VisibilityContext): Promise<string[]> {
    return ctx?.requestingUserId ? this.userBlocks.hiddenUserIds(ctx.requestingUserId) : []
  }
}
