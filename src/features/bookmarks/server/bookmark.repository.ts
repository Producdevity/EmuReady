import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { bypassesSettingVisibility } from '@/server/policies/setting-visibility.policy'
import { hiddenCounts, hiddenList, visibleCounts, visibleList } from '@/server/repositories/types'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { ApprovalStatus } from '@orm/client'
import { type BookmarkStore, HandheldBookmarkStore, PcBookmarkStore } from './bookmark.stores'
import { type BookmarkListInput } from './persistence/bookmark-query.prisma'
import type {
  VisibilityContext,
  VisibilityGatedCounts,
  VisibilityGatedList,
} from '@/server/repositories/types'

type BookmarkWriteContext = 'ListingBookmark' | 'PcListingBookmark'

const WRITE_CONTEXTS: Record<ListingType, BookmarkWriteContext> = {
  handheld: 'ListingBookmark',
  pc: 'PcListingBookmark',
}

export class BookmarkRepository extends PrismaWriteRepository<BookmarkWriteContext> {
  private readonly userBlocks = new UserBlockRepository(this.prisma)
  private readonly handheld = new HandheldBookmarkStore(this.prisma)
  private readonly pc = new PcBookmarkStore(this.prisma)

  protected translateWriteError(error: unknown, context: BookmarkWriteContext): never {
    if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
      throw AppError.alreadyExists(context)
    }
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) throw AppError.notFound(context)
    if (isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION)) {
      throw AppError.resourceInUse(context)
    }
    throw AppError.databaseError(context)
  }

  async bookmark(reportType: ListingType, userId: string, reportId: string): Promise<void> {
    const status = await this[reportType].reportStatus(reportId)
    if (!status) throw ResourceError.report(reportType).notFound()
    if (status !== ApprovalStatus.APPROVED) throw ResourceError.bookmark.cannotBookmarkNonApproved()

    await this.executeWrite(
      () => this[reportType].save(userId, reportId),
      WRITE_CONTEXTS[reportType],
    )
  }

  async unbookmark(reportType: ListingType, userId: string, reportId: string): Promise<void> {
    await this.executeWrite(
      () => this[reportType].remove(userId, reportId),
      WRITE_CONTEXTS[reportType],
    )
  }

  async isBookmarked(reportType: ListingType, userId: string, reportId: string): Promise<boolean> {
    const saved = await this[reportType].savedReportIds(userId, [reportId])
    return saved.length > 0
  }

  async bulkStatuses(
    reportType: ListingType,
    userId: string,
    reportIds: string[],
  ): Promise<Record<string, boolean>> {
    const saved = new Set(await this[reportType].savedReportIds(userId, reportIds))
    return Object.fromEntries(reportIds.map((id) => [id, saved.has(id)]))
  }

  listHandheld(input: BookmarkListInput, ctx?: VisibilityContext) {
    return this.list(this.handheld, input, ctx)
  }

  listPc(input: BookmarkListInput, ctx?: VisibilityContext) {
    return this.list(this.pc, input, ctx)
  }

  async counts(
    userId: string,
    ctx?: VisibilityContext,
  ): Promise<VisibilityGatedCounts<{ listingBookmarks: number; pcListingBookmarks: number }>> {
    const hiddenUserIds = await this.hiddenAuthorsFor(userId, ctx)
    if (!hiddenUserIds) return hiddenCounts()

    const [listingBookmarks, pcListingBookmarks] = await Promise.all([
      this.handheld.savedCount(userId, hiddenUserIds),
      this.pc.savedCount(userId, hiddenUserIds),
    ])
    return visibleCounts({ listingBookmarks, pcListingBookmarks })
  }

  private async list<Item>(
    store: BookmarkStore<Item>,
    input: BookmarkListInput,
    ctx?: VisibilityContext,
  ): Promise<VisibilityGatedList<Item>> {
    const hiddenUserIds = await this.hiddenAuthorsFor(input.userId, ctx)
    if (!hiddenUserIds) return hiddenList()

    const pagination = resolvePagination({ page: input.page, limit: input.limit })
    const [items, total] = await Promise.all([
      store.page(input, hiddenUserIds, { skip: pagination.skip, take: pagination.take }),
      store.total(input, hiddenUserIds),
    ])
    return visibleList(items, paginationResult(total, pagination))
  }

  /** The authors to leave out for this viewer, or null when they may not see the bookmarks. */
  private async hiddenAuthorsFor(
    userId: string,
    ctx?: VisibilityContext,
  ): Promise<string[] | null> {
    if (await this.isBookmarksHidden(userId, ctx)) return null
    const hiddenUserIds = await this.hiddenUserIdsFor(ctx)
    return hiddenUserIds.includes(userId) ? null : hiddenUserIds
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
