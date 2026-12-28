'use client'

import { type ReactNode } from 'react'
import { ListingDetailSkeleton } from '@/app/listings/shared/components'
import { REPORT_KINDS } from '@/data/report-kinds'
import { MissingReport } from '@/features/reports/delete/client/MissingReport'
import { BlockedReportNotice } from '@/features/user-blocks/client/components/BlockedReportNotice'
import { getBlockedContent } from '@/features/user-blocks/client/utils/getBlockedContent'
import { type ListingType } from '@/schemas/common'
import sanitizeForClient from '@/utils/sanitizeForClient'

interface Props<TReport> {
  reportType: ListingType
  reportId: string
  query: { data: TReport | null | undefined; isPending: boolean; error: unknown }
  children: (report: TReport) => ReactNode
}

export function ReportDetailLoader<TReport>(props: Props<TReport>) {
  const skeleton = <ListingDetailSkeleton variant={props.reportType} />
  const backHref = REPORT_KINDS[props.reportType].path

  if (props.query.isPending) return skeleton

  const blocked = getBlockedContent(props.query.error)
  if (blocked) return <BlockedReportNotice blocked={blocked} backHref={backHref} />

  if (props.query.error || !props.query.data) {
    return (
      <MissingReport
        reportType={props.reportType}
        reportId={props.reportId}
        backHref={backHref}
        skeleton={skeleton}
      />
    )
  }

  return props.children(sanitizeForClient(props.query.data))
}
