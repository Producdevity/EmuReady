import { type z } from 'zod'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { mobileHandheldFilters, mobilePcFilters } from './mobile-report-filters'
import type {
  GetMobileHandheldReportsSchema,
  GetMobilePcReportsSchema,
} from '@/features/reports/list/shared/mobile-report-query.schemas'
import type {
  MobileHandheldReportListSchema,
  MobilePcReportListSchema,
} from '@/features/reports/list/shared/report-list.schemas'

type ListReader = Pick<
  ReportListService,
  'handheldDetailPage' | 'handheldPageWithNotes' | 'pcDetailPage' | 'pcPageWithNotes'
>

export class MobileReportListService {
  constructor(private readonly lists: ListReader) {}

  handheld(
    { includeCustomFieldValues, ...filters }: z.output<typeof GetMobileHandheldReportsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof MobileHandheldReportListSchema>> {
    const query = mobileHandheldFilters(filters)
    return includeCustomFieldValues
      ? this.lists.handheldDetailPage(query, viewer)
      : this.lists.handheldPageWithNotes(query, viewer)
  }

  async pc(
    { includeCustomFieldValues, ...filters }: z.output<typeof GetMobilePcReportsSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof MobilePcReportListSchema>> {
    const query = mobilePcFilters(filters)
    const { listings, pagination } = includeCustomFieldValues
      ? await this.lists.pcDetailPage(query, viewer)
      : await this.lists.pcPageWithNotes(query, viewer)
    return {
      listings: listings.map((report) => ({ ...report, commentCount: report._count.comments })),
      pagination,
    }
  }
}
