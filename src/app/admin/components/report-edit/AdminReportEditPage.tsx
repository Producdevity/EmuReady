'use client'

import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { getAuthorName } from '@/app/admin/utils/user-name'
import { type AdminListQuery, AdminErrorState, AdminPage, StatusBadge } from '@/components/admin'
import { Button, ListSkeleton, LocalizedDate } from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { type ReportType } from '@/lib/analytics'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
import { type ApprovalStatus } from '@orm'

interface EditedReport {
  id: string
  status: ApprovalStatus
  createdAt: Date
  author: { name: string | null } | null
}

interface Props<TReport> {
  reportType: ReportType
  query: Pick<AdminListQuery, 'error' | 'refetch'> & { data: TReport | undefined }
  children: (report: TReport) => ReactNode
}

export function AdminReportEditPage<TReport extends EditedReport>(props: Props<TReport>) {
  const { path, label, noun } = REPORT_KINDS[props.reportType]
  const { data: report, error } = props.query
  const isNotFound = isTRPCNotFoundError(error)

  return (
    <AdminPage
      title="Edit report"
      back={{ href: `/admin${path}`, label: `${label}s` }}
      badge={report && <StatusBadge status={report.status} />}
      subtitle={
        report && (
          <>
            {`By ${getAuthorName(report.author)}, `}
            <LocalizedDate date={report.createdAt} format="date" />
            {`. ID ${report.id}`}
          </>
        )
      }
      actions={
        report && (
          <Button asChild variant="secondary" size="sm">
            <Link href={reportHref(props.reportType, report.id)} target="_blank">
              <ExternalLink aria-hidden />
              View report
            </Link>
          </Button>
        )
      }
    >
      {report && props.children(report)}
      {!report && error && (
        <AdminErrorState
          title={isNotFound ? `${label} not found` : `Unable to load ${noun}`}
          message={
            isNotFound ? 'The report was deleted or never existed.' : 'The server did not answer.'
          }
          onRetry={() => void props.query.refetch()}
        />
      )}
      {!report && !error && <ListSkeleton rows={6} />}
    </AdminPage>
  )
}
