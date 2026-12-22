'use client'

import { type ReactNode } from 'react'
import { AdminErrorState } from '@/components/admin/AdminErrorState'
import { LoadingSpinner } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type ReportType } from '@/lib/analytics'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'

interface Props<TReport> {
  reportType: ReportType
  query: {
    data: TReport | null | undefined
    isPending: boolean
    error: unknown
    refetch: () => unknown
  }
  gameTitle: (report: TReport) => string
  children: (report: TReport) => ReactNode
}

export function AdminReportEditPage<TReport>(props: Props<TReport>) {
  const { label, noun } = REPORT_KINDS[props.reportType]

  if (props.query.isPending) {
    return (
      <div className="container mx-auto px-4 py-8">
        <LoadingSpinner text={`Loading ${noun}...`} />
      </div>
    )
  }

  if (props.query.error || !props.query.data) {
    const isNotFound = !props.query.error || isTRPCNotFoundError(props.query.error)
    return (
      <AdminErrorState
        title={isNotFound ? `${label} not found` : `Unable to load ${noun}`}
        message={
          isNotFound
            ? `The ${noun} you are trying to edit was not found or is no longer available.`
            : `The ${noun} data could not be loaded. Please try again.`
        }
        onRetry={() => void props.query.refetch()}
      />
    )
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Edit {label}</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Modify the {noun} for {props.gameTitle(props.query.data)}
        </p>
      </div>

      {props.children(props.query.data)}
    </div>
  )
}
