'use client'

import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { useReportsBrowser } from '@/features/reports/browse/client/reports/useReportsBrowser'
import { type FirstReportsPage } from '@/features/reports/browse/shared/list-inputs'
import { type ListingType } from '@/schemas/common'
import { ReportList } from './ReportList'

interface Props {
  type: ListingType
  firstPage: Promise<FirstReportsPage | null>
}

export function ReportsPage(props: Props) {
  const browser = useReportsBrowser(props.type, props.firstPage)

  return <ReportList browser={browser} footer={<CommunitySupportBanner variant="list" />} />
}
