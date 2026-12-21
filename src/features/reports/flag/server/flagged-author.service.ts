import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { type ReportStatus } from '@orm/client'
import { type FlaggedAuthorRepository } from './flagged-author.repository'

export class FlaggedAuthorService {
  constructor(private readonly repository: FlaggedAuthorRepository) {}

  async stats(authorId: string) {
    const counts = await this.repository.counts(authorId)
    return { totalReports: counts.flags, reportedListingsCount: counts.flaggedReports }
  }

  async check(authorId: string) {
    const counts = await this.repository.counts(authorId)
    return { hasReports: counts.flags > 0, reportCount: counts.flags }
  }

  async flags(query: { userId: string; status?: ReportStatus; page: number; limit: number }) {
    const pagination = resolvePagination(query)
    const end = pagination.skip + pagination.take
    const newest = await this.repository.newest({
      authorId: query.userId,
      status: query.status,
      take: end,
    })
    const merged = [
      ...newest.handheld.map((flag) => ({
        id: flag.id,
        listingType: 'handheld' as const,
        listingId: flag.listingId,
        gameTitle: flag.listing.game.title,
        reason: flag.reason,
        description: flag.description,
        status: flag.status,
        reportedBy: flag.reportedBy,
        reviewedBy: flag.reviewedBy,
        reviewNotes: flag.reviewNotes,
        createdAt: flag.createdAt,
      })),
      ...newest.pc.map((flag) => ({
        id: flag.id,
        listingType: 'pc' as const,
        listingId: flag.pcListingId,
        gameTitle: flag.pcListing.game.title,
        reason: flag.reason,
        description: flag.description,
        status: flag.status,
        reportedBy: flag.reportedBy,
        reviewedBy: flag.reviewedBy,
        reviewNotes: flag.reviewNotes,
        createdAt: flag.createdAt,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

    return {
      reports: merged.slice(pagination.skip, end),
      pagination: paginationResult(newest.total, pagination),
    }
  }
}
