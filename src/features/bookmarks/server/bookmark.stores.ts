import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { type ApprovalStatus, Prisma } from '@orm/client'
import {
  bookmarkedReportWhere,
  type BookmarkListInput,
  bookmarkOrder,
  handheldBookmarksWhere,
  pcBookmarksWhere,
} from './persistence/bookmark-query.prisma'
import { HANDHELD_BOOKMARK_SELECT, PC_BOOKMARK_SELECT } from './persistence/bookmark.prisma'

type HandheldBookmark = Prisma.ListingBookmarkGetPayload<{
  select: typeof HANDHELD_BOOKMARK_SELECT
}>
type PcBookmark = Prisma.PcListingBookmarkGetPayload<{ select: typeof PC_BOOKMARK_SELECT }>

interface PageBounds {
  skip: number
  take: number
}

export abstract class BookmarkStore<Item> extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  abstract reportStatus(reportId: string): Promise<ApprovalStatus | null>
  abstract save(userId: string, reportId: string): Promise<void>
  abstract remove(userId: string, reportId: string): Promise<void>
  abstract savedReportIds(userId: string, reportIds: string[]): Promise<string[]>
  abstract page(
    input: BookmarkListInput,
    hiddenUserIds: string[],
    page: PageBounds,
  ): Promise<Item[]>
  abstract total(input: BookmarkListInput, hiddenUserIds: string[]): Promise<number>
  abstract savedCount(userId: string, hiddenUserIds: string[]): Promise<number>
}

export class HandheldBookmarkStore extends BookmarkStore<HandheldBookmark> {
  async reportStatus(reportId: string) {
    const report = await this.prisma.listing.findUnique({
      where: { id: reportId, ...NOT_DELETED },
      select: { status: true },
    })
    return report?.status ?? null
  }

  async save(userId: string, listingId: string) {
    await this.prisma.listingBookmark.upsert({
      where: { userId_listingId: { userId, listingId } },
      create: { userId, listingId },
      update: {},
      select: { id: true },
    })
  }

  async remove(userId: string, listingId: string) {
    await this.prisma.listingBookmark.deleteMany({ where: { userId, listingId } })
  }

  async savedReportIds(userId: string, reportIds: string[]) {
    const bookmarks = await this.prisma.listingBookmark.findMany({
      where: { userId, listingId: { in: reportIds } },
      select: { listingId: true },
    })
    return bookmarks.map((bookmark) => bookmark.listingId)
  }

  page(input: BookmarkListInput, hiddenUserIds: string[], page: PageBounds) {
    const { savedAt, report } = bookmarkOrder(input)
    return this.prisma.listingBookmark.findMany({
      where: handheldBookmarksWhere(input, hiddenUserIds),
      select: HANDHELD_BOOKMARK_SELECT,
      orderBy: [
        report ? { listing: report } : { createdAt: savedAt },
        { id: Prisma.SortOrder.asc },
      ],
      ...page,
    })
  }

  total(input: BookmarkListInput, hiddenUserIds: string[]) {
    return this.prisma.listingBookmark.count({
      where: handheldBookmarksWhere(input, hiddenUserIds),
    })
  }

  savedCount(userId: string, hiddenUserIds: string[]) {
    return this.prisma.listingBookmark.count({
      where: { userId, listing: bookmarkedReportWhere(hiddenUserIds) },
    })
  }
}

export class PcBookmarkStore extends BookmarkStore<PcBookmark> {
  async reportStatus(reportId: string) {
    const report = await this.prisma.pcListing.findUnique({
      where: { id: reportId, ...NOT_DELETED },
      select: { status: true },
    })
    return report?.status ?? null
  }

  async save(userId: string, pcListingId: string) {
    await this.prisma.pcListingBookmark.upsert({
      where: { userId_pcListingId: { userId, pcListingId } },
      create: { userId, pcListingId },
      update: {},
      select: { id: true },
    })
  }

  async remove(userId: string, pcListingId: string) {
    await this.prisma.pcListingBookmark.deleteMany({ where: { userId, pcListingId } })
  }

  async savedReportIds(userId: string, reportIds: string[]) {
    const bookmarks = await this.prisma.pcListingBookmark.findMany({
      where: { userId, pcListingId: { in: reportIds } },
      select: { pcListingId: true },
    })
    return bookmarks.map((bookmark) => bookmark.pcListingId)
  }

  page(input: BookmarkListInput, hiddenUserIds: string[], page: PageBounds) {
    const { savedAt, report } = bookmarkOrder(input)
    return this.prisma.pcListingBookmark.findMany({
      where: pcBookmarksWhere(input, hiddenUserIds),
      select: PC_BOOKMARK_SELECT,
      orderBy: [
        report ? { pcListing: report } : { createdAt: savedAt },
        { id: Prisma.SortOrder.asc },
      ],
      ...page,
    })
  }

  total(input: BookmarkListInput, hiddenUserIds: string[]) {
    return this.prisma.pcListingBookmark.count({ where: pcBookmarksWhere(input, hiddenUserIds) })
  }

  savedCount(userId: string, hiddenUserIds: string[]) {
    return this.prisma.pcListingBookmark.count({
      where: { userId, pcListing: bookmarkedReportWhere(hiddenUserIds) },
    })
  }
}
