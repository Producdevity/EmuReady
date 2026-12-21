import { type z } from 'zod'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { ApprovalStatus } from '@orm/client'
import type {
  GetMobilePcReportsSchema,
  MobilePcReportsPageSchema,
} from '../shared/pc-reports.schemas'

/** PC Reports as the app reads them. */
export class PcReportsService {
  constructor(private readonly lists: Pick<ReportListService, 'pcPageWithNotes'>) {}

  async page(
    { osList, ...input }: z.output<typeof GetMobilePcReportsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof MobilePcReportsPageSchema>> {
    const { pcListings, pagination } = await this.lists.pcPageWithNotes(
      { ...input, osFilter: osList, approvalStatus: ApprovalStatus.APPROVED },
      viewer,
    )
    return {
      listings: pcListings.map((report) => ({ ...report, commentCount: report._count.comments })),
      pagination,
    }
  }
}
