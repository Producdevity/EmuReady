import {
  cursorPage,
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
import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import {
  paginationResult,
  resolvePagination,
  type ResolvedPagination,
} from '@/server/utils/pagination'
import { andWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus, type Prisma } from '@orm/client'
import {
  type HandheldPageQuery,
  type PcPageQuery,
  ReportListRepository,
} from './report-list.repository'
import { type PresentableReport, presentReports } from './report-view'
import { ReportViewerStateRepository } from './report-viewer-state.repository'

type ViewerFilterKeys = 'viewer' | 'showNsfw'

interface PageInput extends ReportSort {
  page: number
  limit: number
}

interface ReportRecords<Report> {
  records: Report[]
  total: number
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

export class ReportListService {
  constructor(
    private readonly repository: ReportListRepository,
    private readonly viewerState: ReportViewerStateRepository,
    private readonly blocks: Pick<ReportBlockGuard, 'hiddenUserIds'>,
  ) {}

  handheldPage(input: HandheldPageInput, viewer: ListViewer) {
    return this.handheldReports((query) => this.repository.handheldSummaries(query), input, viewer)
  }

  handheldPageWithNotes(input: HandheldPageInput, viewer: ListViewer) {
    return this.handheldReports(
      (query) => this.repository.handheldSummariesWithNotes(query),
      input,
      viewer,
    )
  }

  handheldDetailPage(input: HandheldPageInput, viewer: ListViewer) {
    return this.handheldReports((query) => this.repository.handheldDetails(query), input, viewer)
  }

  async pcPage(input: PcPageInput, viewer: ListViewer) {
    const { listings, pagination } = await this.pcReports(
      (query) => this.repository.pcSummaries(query),
      input,
      viewer,
    )
    return { pcListings: listings, pagination }
  }

  pcPageWithNotes(input: PcPageInput, viewer: ListViewer) {
    return this.pcReports((query) => this.repository.pcSummariesWithNotes(query), input, viewer)
  }

  pcDetailPage(input: PcPageInput, viewer: ListViewer) {
    return this.pcReports((query) => this.repository.pcDetails(query), input, viewer)
  }

  async handheldCards(input: HandheldListFilters & CursorInput, viewer: ListViewer) {
    const { cursor, limit, ...filters } = input
    const visible = (await this.filtersFor(viewer)).handheld(filters)
    const records = await this.repository.handheldCards({
      where: andWhere(visible, cursor && reportsAfterWhere(cursor)),
      orderBy: handheldReportOrderBy(),
      take: limit + 1,
    })
    return cursorPage(records, limit)
  }

  async pcCards(input: PcListFilters & CursorInput, viewer: ListViewer) {
    const { cursor, limit, ...filters } = input
    const visible = (await this.filtersFor(viewer)).pc(filters)
    const records = await this.repository.pcCards({
      where: andWhere(visible, cursor && reportsAfterWhere(cursor)),
      orderBy: pcReportOrderBy(),
      take: limit + 1,
    })
    return cursorPage(records, limit)
  }

  async handheldCombinations(filters: HandheldListFilters, viewer: ListViewer) {
    return this.repository.handheldCombinations((await this.filtersFor(viewer)).handheld(filters))
  }

  async pcCombinations(filters: PcListFilters, viewer: ListViewer) {
    return this.repository.pcCombinations((await this.filtersFor(viewer)).pc(filters))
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

  async filtersFor(viewer: ListViewer) {
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    const visibility = viewerFilters(viewer)
    return {
      handheld: (filters: HandheldListFilters) =>
        handheldReportListWhere({ ...filters, ...visibility }, hiddenUserIds),
      pc: (filters: PcListFilters) =>
        pcReportListWhere({ ...filters, ...visibility }, hiddenUserIds),
    }
  }

  private async handheldReports<Report extends PresentableReport>(
    read: (query: HandheldPageQuery) => Promise<ReportRecords<Report>>,
    input: HandheldPageInput,
    viewer: ListViewer,
  ) {
    const pagination = resolvePagination(input)
    const result = await read({
      where: (await this.filtersFor(viewer)).handheld(input),
      orderBy: handheldReportOrderBy(input),
      ...pageQuery(pagination),
    })
    return this.present('handheld', result, pagination, viewer)
  }

  private async pcReports<Report extends PresentableReport>(
    read: (query: PcPageQuery) => Promise<ReportRecords<Report>>,
    input: PcPageInput,
    viewer: ListViewer,
  ) {
    const pagination = resolvePagination(input)
    const result = await read({
      where: (await this.filtersFor(viewer)).pc(input),
      orderBy: pcReportOrderBy(input),
      ...pageQuery(pagination),
    })
    return this.present('pc', result, pagination, viewer)
  }

  private async present<Report extends PresentableReport>(
    reportType: ListingType,
    { records, total }: ReportRecords<Report>,
    pagination: ResolvedPagination,
    viewer: ListViewer,
  ) {
    return {
      listings: await presentReports(this.viewerState, reportType, records, viewer),
      pagination: paginationResult(total, pagination),
    }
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
