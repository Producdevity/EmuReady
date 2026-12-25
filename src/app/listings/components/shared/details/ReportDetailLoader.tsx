'use client'

import { type ReactNode } from 'react'
import { LoadError } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { MissingReport } from '@/features/reports/delete/client/MissingReport'
import { BlockedReportNotice } from '@/features/user-blocks/client/components/BlockedReportNotice'
import { getBlockedContent } from '@/features/user-blocks/client/utils/getBlockedContent'
import { isRefusedTRPCError } from '@/lib/trpc-client-errors'
import { type ListingType } from '@/schemas/common'
import sanitizeForClient from '@/utils/sanitizeForClient'
import { type ReportPreview } from './report-preview'
import { ReportDetailSkeleton } from './ReportDetailSkeleton'

interface Props<TReport> {
  reportType: ListingType
  reportId: string
  preview: ReportPreview | undefined
  query: {
    data: TReport | null | undefined
    isPending: boolean
    isRefetching: boolean
    error: unknown
    refetch: () => unknown
  }
  children: (report: TReport) => ReactNode
}

export function ReportDetailLoader<TReport>(props: Props<TReport>) {
  const skeleton = <ReportDetailSkeleton preview={props.preview} />
  const backHref = REPORT_KINDS[props.reportType].path

  if (props.query.isPending) return skeleton

  const blocked = getBlockedContent(props.query.error)
  if (blocked) return <BlockedReportNotice blocked={blocked} backHref={backHref} />

  if (props.query.error && !isRefusedTRPCError(props.query.error)) {
    return (
      <LoadError
        title="The report could not be loaded"
        error={props.query.error}
        onRetry={() => void props.query.refetch()}
        isRetrying={props.query.isRefetching}
        className="py-24"
      />
    )
  }

  if (!props.query.data) {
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
