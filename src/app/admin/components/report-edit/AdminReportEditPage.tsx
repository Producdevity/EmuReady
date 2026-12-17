'use client'

import { type ReactNode } from 'react'
import { AdminErrorState } from '@/components/admin/AdminErrorState'
import { LoadingSpinner } from '@/components/ui'
import { type ReportType } from '@/lib/analytics'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'

const KIND_COPY: Record<ReportType, { label: string; noun: string }> = {
  handheld: { label: 'Handheld Report', noun: 'handheld report' },
  pc: { label: 'PC Report', noun: 'PC report' },
}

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
  const copy = KIND_COPY[props.reportType]
  const noun = copy.noun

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
        title={isNotFound ? `${copy.label} not found` : `Unable to load ${noun}`}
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
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Edit {copy.label}</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Modify the {noun} for {props.gameTitle(props.query.data)}
        </p>
      </div>

      {props.children(props.query.data)}
    </div>
  )
}
