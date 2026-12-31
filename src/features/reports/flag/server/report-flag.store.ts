import { type FlagPageQuery } from '@/features/reports/flag/shared/report-flag.schemas'
import { type ReportCacheTarget } from '@/features/reports/server/report-caches'
import { type ReportWhere } from '@/features/reports/server/report-visibility.policy'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { PrismaRepository } from '@/server/persistence/prisma.repository'
import { gameTitleWhere, typedWords } from '@/server/persistence/title-search'
import { resolvePagination } from '@/server/utils/pagination'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { withRetryTransaction } from '@/server/utils/transactions'
import {
  type ApprovalStatus,
  Prisma,
  type PrismaClient,
  type ReportReason,
  ReportStatus,
} from '@orm/client'

export interface FlagModerationRecord {
  id: string
  reportedById: string
  reason: ReportReason
  status: ReportStatus
  report: ReportCacheTarget & { authorId: string | null }
}

export interface NewFlag {
  reportId: string
  reporterId: string
  reason: ReportReason
  description?: string
}

export interface FlagReview {
  id: string
  status: ReportStatus
  reviewNotes?: string
  reviewerId: string
  reviewedAt: Date
}

export interface FlaggedReportRejection {
  reportId: string
  reviewerId: string
  reviewNotes?: string
  processedAt: Date
}

type FlagOperation<Flag, ModerationFlag, T> = (
  store: ReportFlagStore<Flag, ModerationFlag>,
  tx: Prisma.TransactionClient,
) => Promise<T>

const mode = Prisma.QueryMode.insensitive

const OPEN_STATUSES = [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW]

export function flagPageWhere(query: FlagPageQuery) {
  const search = query.search?.trim()
  return {
    filters: {
      ...(query.isOpen ? { status: { in: OPEN_STATUSES } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.reason ? { reason: query.reason } : {}),
    },
    search: search
      ? {
          game: gameTitleWhere(search),
          text:
            typedWords(search).length > 0
              ? [
                  { reportedBy: { name: { contains: search, mode } } },
                  { description: { contains: search, mode } },
                ]
              : [],
        }
      : null,
  }
}

export function flagPageOrder(query: FlagPageQuery) {
  const direction = query.sortDirection ?? Prisma.SortOrder.desc
  switch (query.sortField) {
    case 'updatedAt':
      return { updatedAt: direction }
    case 'status':
      return { status: direction }
    case 'reason':
      return { reason: direction }
    default:
      return { createdAt: direction }
  }
}

export function flagPageRange(query: FlagPageQuery) {
  const { skip, take } = resolvePagination(query)
  return { skip, take }
}

export abstract class ReportFlagStore<Flag, ModerationFlag> extends PrismaRepository {
  abstract readonly reportType: ListingType
  abstract readonly reportIdKey: 'listingId' | 'pcListingId'

  constructor(
    protected readonly owner: PrismaClient,
    private readonly transactionClient: Prisma.TransactionClient | null = null,
  ) {
    super(transactionClient ?? owner)
  }

  protected abstract withTransaction(
    tx: Prisma.TransactionClient,
  ): ReportFlagStore<Flag, ModerationFlag>

  abstract flagTarget(
    where: ReportWhere,
  ): Promise<{ authorId: string | null; status: ApprovalStatus; emulatorId: string } | null>
  abstract hasFlagged(reportId: string, reporterId: string): Promise<boolean>
  protected abstract insert(flag: NewFlag): Promise<{ id: string }>
  abstract findForModeration(id: string): Promise<FlagModerationRecord | null>
  abstract rejectReport(rejection: FlaggedReportRejection): Promise<void>
  protected abstract writeReview(review: FlagReview): Promise<{ id: string; status: ReportStatus }>
  protected abstract remove(id: string): Promise<{ id: string }>
  abstract countByStatus(): Promise<{ status: ReportStatus; count: number }[]>
  abstract page(query: FlagPageQuery): Promise<{ flags: ModerationFlag[]; total: number }>
  abstract pageWithoutReporterEmail(query: FlagPageQuery): Promise<{ flags: Flag[]; total: number }>
  abstract find(id: string): Promise<Flag | null>

  transaction<T>(operation: FlagOperation<Flag, ModerationFlag, T>): Promise<T> {
    if (this.transactionClient !== null) return operation(this, this.transactionClient)
    return this.owner.$transaction((tx) => operation(this.withTransaction(tx), tx))
  }

  moderation<T>(operation: FlagOperation<Flag, ModerationFlag, T>): Promise<T> {
    if (this.transactionClient !== null) {
      return AppError.internalError('Flag moderation requires a transaction owner')
    }
    return withRetryTransaction(this.owner, (tx) => operation(this.withTransaction(tx), tx), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    })
  }

  async create(flag: NewFlag): Promise<{ id: string }> {
    try {
      return await this.insert(flag)
    } catch (error) {
      if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
        return ResourceError.reportFlag(this.reportType).alreadyExists()
      }
      throw error
    }
  }

  review(review: FlagReview): Promise<{ id: string; status: ReportStatus }> {
    return this.orNotFound(() => this.writeReview(review))
  }

  delete(id: string): Promise<{ id: string }> {
    return this.orNotFound(() => this.remove(id))
  }

  private async orNotFound<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation()
    } catch (error) {
      if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
        return ResourceError.reportFlag(this.reportType).notFound()
      }
      throw error
    }
  }
}
