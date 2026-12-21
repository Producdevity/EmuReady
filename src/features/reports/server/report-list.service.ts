import {
  handheldReportOrderBy,
  pcReportOrderBy,
  type ReportPosition,
  reportsAfterWhere,
  type ReportSort,
} from '@/features/reports/server/report-list-order'
import {
  handheldReportListWhere,
  type HandheldReportFilters,
  type PcReportFilters,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import {
  paginationResult,
  resolvePagination,
  type ResolvedPagination,
} from '@/server/utils/pagination'
import { andWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus, type Prisma } from '@orm/client'
import { ReportListRepository } from './report-list.repository'
import { presentReports } from './report-view'
import { ReportViewerStateRepository } from './report-viewer-state.repository'

type ViewerFilterKeys = 'viewer' | 'showNsfw'

interface PageInput extends ReportSort {
  page: number
  limit: number
}

interface CursorInput {
  cursor?: ReportPosition
  limit: number
}

export type HandheldListFilters = Omit<HandheldReportFilters, ViewerFilterKeys>
export type PcListFilters = Omit<PcReportFilters, ViewerFilterKeys>
type HandheldPageInput = HandheldListFilters & PageInput
type PcPageInput = PcListFilters & PageInput

const FEATURED_MIN_SUCCESS_RATE = 0.7
const HOME_FEATURED_COUNT = 3

function viewerFilters({ showNsfw, ...viewer }: ListViewer) {
  return { viewer, showNsfw: showNsfw ?? undefined }
}

function pageQuery({ skip, take }: ResolvedPagination) {
  return { skip, take }
}

/** Expects one record more than `limit`, which shows whether another page follows. */
function cursorPage<Report extends ReportPosition>(records: Report[], limit: number) {
  const items = records.slice(0, limit)
  return { items, next: records.length > limit ? (items.at(-1) ?? null) : null }
}

export class ReportListService {
  constructor(
    private readonly repository: ReportListRepository,
    private readonly viewerState: ReportViewerStateRepository,
    private readonly blocks: Pick<ReportBlockGuard, 'hiddenUserIds'>,
  ) {}

  async handheldPage(input: HandheldPageInput, viewer: ListViewer) {
    const pagination = resolvePagination(input)
    const result = await this.repository.handheldSummaries({
      where: await this.handheldWhere(input, viewer),
      orderBy: handheldReportOrderBy(input),
      ...pageQuery(pagination),
    })
    return {
      listings: await presentReports(this.viewerState, 'handheld', result.records, viewer),
      pagination: paginationResult(result.total, pagination),
    }
  }

  async handheldPageWithNotes(input: HandheldPageInput, viewer: ListViewer) {
    const pagination = resolvePagination(input)
    const result = await this.repository.handheldSummariesWithNotes({
      where: await this.handheldWhere(input, viewer),
      orderBy: handheldReportOrderBy(input),
      ...pageQuery(pagination),
    })
    return {
      listings: await presentReports(this.viewerState, 'handheld', result.records, viewer),
      pagination: paginationResult(result.total, pagination),
    }
  }

  async handheldDetailPage(input: HandheldPageInput, viewer: ListViewer) {
    const pagination = resolvePagination(input)
    const result = await this.repository.handheldDetails({
      where: await this.handheldWhere(input, viewer),
      orderBy: handheldReportOrderBy(input),
      ...pageQuery(pagination),
    })
    return {
      listings: await presentReports(this.viewerState, 'handheld', result.records, viewer),
      pagination: paginationResult(result.total, pagination),
    }
  }

  async pcPage(input: PcPageInput, viewer: ListViewer) {
    const pagination = resolvePagination(input)
    const result = await this.repository.pcSummaries({
      where: await this.pcWhere(input, viewer),
      orderBy: pcReportOrderBy(input),
      ...pageQuery(pagination),
    })
    return {
      pcListings: await presentReports(this.viewerState, 'pc', result.records, viewer),
      pagination: paginationResult(result.total, pagination),
    }
  }

  async pcPageWithNotes(input: PcPageInput, viewer: ListViewer) {
    const pagination = resolvePagination(input)
    const result = await this.repository.pcSummariesWithNotes({
      where: await this.pcWhere(input, viewer),
      orderBy: pcReportOrderBy(input),
      ...pageQuery(pagination),
    })
    return {
      pcListings: await presentReports(this.viewerState, 'pc', result.records, viewer),
      pagination: paginationResult(result.total, pagination),
    }
  }

  /** Newest first, starting after `cursor`. */
  async handheldCards(input: HandheldListFilters & CursorInput, viewer: ListViewer) {
    const { cursor, limit, ...filters } = input
    const visible = await this.handheldWhere(filters, viewer)
    const records = await this.repository.handheldCards({
      where: andWhere(visible, cursor && reportsAfterWhere(cursor)),
      orderBy: handheldReportOrderBy(),
      take: limit + 1,
    })
    return cursorPage(records, limit)
  }

  /** Newest first, starting after `cursor`. */
  async pcCards(input: PcListFilters & CursorInput, viewer: ListViewer) {
    const { cursor, limit, ...filters } = input
    const visible = await this.pcWhere(filters, viewer)
    const records = await this.repository.pcCards({
      where: andWhere(visible, cursor && reportsAfterWhere(cursor)),
      orderBy: pcReportOrderBy(),
      take: limit + 1,
    })
    return cursorPage(records, limit)
  }

  async handheldCombinations(filters: HandheldListFilters, viewer: ListViewer) {
    return this.repository.handheldCombinations(await this.handheldWhere(filters, viewer))
  }

  async pcCombinations(filters: PcListFilters, viewer: ListViewer) {
    return this.repository.pcCombinations(await this.pcWhere(filters, viewer))
  }

  async newest(viewer: ListViewer) {
    return this.featured(viewer, {
      orderBy: handheldReportOrderBy(),
      take: HOME_FEATURED_COUNT,
    })
  }

  async bestRated(viewer: ListViewer, limit: number) {
    return this.featured(viewer, {
      extra: { successRate: { gte: FEATURED_MIN_SUCCESS_RATE }, voteCount: { gte: 1 } },
      orderBy: handheldReportOrderBy({ sortField: 'successRate' }),
      take: limit,
    })
  }

  catalogCounts() {
    return this.repository.catalogCounts()
  }

  private async handheldWhere(filters: HandheldListFilters, viewer: ListViewer) {
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    return handheldReportListWhere({ ...filters, ...viewerFilters(viewer) }, hiddenUserIds)
  }

  private async pcWhere(filters: PcListFilters, viewer: ListViewer) {
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    return pcReportListWhere({ ...filters, ...viewerFilters(viewer) }, hiddenUserIds)
  }

  /** Featured lists show everyone, moderators included, what members see: no banned authors. */
  private async featured(
    viewer: ListViewer,
    query: {
      extra?: Prisma.ListingWhereInput
      orderBy: Prisma.ListingOrderByWithRelationInput[]
      take: number
    },
  ) {
    const asMember = { ...viewer, role: null, permissions: null }
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    const visible = handheldReportListWhere(
      { approvalStatus: ApprovalStatus.APPROVED, ...viewerFilters(asMember) },
      hiddenUserIds,
    )
    const records = await this.repository.handheldFeatured({
      where: andWhere(visible, query.extra),
      orderBy: query.orderBy,
      take: query.take,
    })
    return presentReports(this.viewerState, 'handheld', records, asMember)
  }
}

export function createReportListService(
  prisma: PrismaRepositoryClient,
  blocks: ReportBlockGuard,
): ReportListService {
  return new ReportListService(
    new ReportListRepository(prisma),
    new ReportViewerStateRepository(prisma, new VerifiedDeveloperRepository(prisma)),
    blocks,
  )
}
