import { type z } from 'zod'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { mobilePcFilters } from './mobile-report-filters'
import type {
  GetMobilePcReportsSchema,
  MobilePcReportsPageSchema,
} from '@/features/reports/list/shared/pc-reports.schemas'

export class PcReportsService {
  constructor(private readonly lists: Pick<ReportListService, 'pcPageWithNotes'>) {}

  async page(
    input: z.output<typeof GetMobilePcReportsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof MobilePcReportsPageSchema>> {
    const { pcListings, pagination } = await this.lists.pcPageWithNotes(
      mobilePcFilters(input),
      viewer,
    )
    return {
      listings: pcListings.map((report) => ({ ...report, commentCount: report._count.comments })),
      pagination,
    }
  }
}
