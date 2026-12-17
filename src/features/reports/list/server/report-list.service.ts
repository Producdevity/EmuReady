import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { type ReportViewer } from '@/server/policies/report-visibility.policy'
import { paginate } from '@/server/utils/pagination'
import { handheldReportOrderBy, pcReportOrderBy } from '@/server/utils/report-list-order'
import {
  handheldReportListWhere,
  type HandheldReportFilters,
  type PcReportFilters,
  pcReportListWhere,
} from '@/server/utils/report-list-where'
import { andWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus, type Prisma, type Role } from '@orm/client'
import { ReportListRepository } from './report-list.repository'
import { presentReports } from './report-view'
import { ReportViewerStateRepository } from './report-viewer-state.repository'

export interface ListViewer extends ReportViewer {
  showNsfw?: boolean | null
}

interface ViewerSession {
  user?: { id: string; role: Role; permissions: string[]; showNsfw?: boolean | null } | null
}

/** The viewer of a web request; signed-out visitors have no id or role. */
export function listViewer(session: ViewerSession | null | undefined): ListViewer {
  const user = session?.user
  return {
    id: user?.id,
    role: user?.role,
    permissions: user?.permissions,
    showNsfw: user?.showNsfw,
  }
}

type ViewerFilterKeys = 'userId' | 'userRole' | 'showNsfw'

interface PageInput {
  page: number
  limit: number
  sortField?: string | null
  sortDirection?: Prisma.SortOrder | null
}

export type HandheldPageInput = Omit<HandheldReportFilters, ViewerFilterKeys> & PageInput
export type PcPageInput = Omit<PcReportFilters, ViewerFilterKeys> & PageInput

const FEATURED_MIN_SUCCESS_RATE = 0.7
const HOME_FEATURED_COUNT = 3

function viewerFilters(viewer: ListViewer) {
  return {
    userId: viewer.id ?? undefined,
    userRole: viewer.role ?? undefined,
    showNsfw: viewer.showNsfw ?? undefined,
  }
}

function pageQuery(input: PageInput) {
  return { skip: (input.page - 1) * input.limit, take: input.limit }
}

export class ReportListService {
  constructor(
    private readonly repository: ReportListRepository,
    private readonly viewerState: ReportViewerStateRepository,
    private readonly blocks: Pick<ReportBlockGuard, 'hiddenUserIds'>,
  ) {}

  async handheldPage(input: HandheldPageInput, viewer: ListViewer) {
    const result = await this.repository.handheldSummaries({
      where: await this.handheldWhere(input, viewer),
      orderBy: handheldReportOrderBy(input.sortField, input.sortDirection),
      ...pageQuery(input),
    })
    return {
      listings: await presentReports(this.viewerState, 'handheld', result.records, viewer),
      pagination: paginate({ total: result.total, page: input.page, limit: input.limit }),
    }
  }

  /** Newest first, with notes and custom fields, as the app keeps list items as report details. */
  async handheldDetailPage(input: HandheldPageInput, viewer: ListViewer) {
    const result = await this.repository.handheldDetails({
      where: await this.handheldWhere(input, viewer),
      orderBy: handheldReportOrderBy(input.sortField, input.sortDirection),
      ...pageQuery(input),
    })
    return {
      listings: await presentReports(this.viewerState, 'handheld', result.records, viewer),
      pagination: paginate({ total: result.total, page: input.page, limit: input.limit }),
    }
  }

  async pcPage(input: PcPageInput, viewer: ListViewer) {
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    const result = await this.repository.pcSummaries({
      where: pcReportListWhere({ ...input, ...viewerFilters(viewer) }, hiddenUserIds),
      orderBy: pcReportOrderBy(input.sortField, input.sortDirection),
      ...pageQuery(input),
    })
    return {
      pcListings: await presentReports(this.viewerState, 'pc', result.records, viewer),
      pagination: paginate({ total: result.total, page: input.page, limit: input.limit }),
    }
  }

  /** The newest approved reports. Banned authors stay hidden here even for moderators. */
  async newest(viewer: ListViewer) {
    return this.featured(viewer, {
      orderBy: [{ createdAt: 'desc' }],
      take: HOME_FEATURED_COUNT,
    })
  }

  /** The best rated approved reports. Banned authors stay hidden here even for moderators. */
  async bestRated(viewer: ListViewer, limit: number) {
    return this.featured(viewer, {
      extra: { successRate: { gte: FEATURED_MIN_SUCCESS_RATE }, voteCount: { gte: 1 } },
      orderBy: [{ successRate: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    })
  }

  catalogCounts() {
    return this.repository.catalogCounts()
  }

  private async handheldWhere(input: HandheldPageInput, viewer: ListViewer) {
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    return handheldReportListWhere({ ...input, ...viewerFilters(viewer) }, hiddenUserIds)
  }

  private async featured(
    viewer: ListViewer,
    query: {
      extra?: Prisma.ListingWhereInput
      orderBy: Prisma.ListingOrderByWithRelationInput[]
      take: number
    },
  ) {
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    const visible = handheldReportListWhere(
      {
        approvalStatus: ApprovalStatus.APPROVED,
        userId: viewer.id ?? undefined,
        showNsfw: viewer.showNsfw ?? undefined,
      },
      hiddenUserIds,
    )
    const records = await this.repository.handheldFeatured({
      where: andWhere(visible, query.extra),
      orderBy: query.orderBy,
      take: query.take,
    })
    return presentReports(this.viewerState, 'handheld', records, {
      id: viewer.id,
      role: null,
      permissions: null,
    })
  }
}

export function createReportListService(
  prisma: PrismaRepositoryClient,
  blocks: ReportBlockGuard,
): ReportListService {
  return new ReportListService(
    new ReportListRepository(prisma),
    new ReportViewerStateRepository(prisma),
    blocks,
  )
}
