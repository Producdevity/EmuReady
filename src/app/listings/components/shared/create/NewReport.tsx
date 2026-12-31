'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { type ListingType } from '@/schemas/common'
import { AddReportSkeleton } from './AddReportSkeleton'
import { ReportEditor } from './ReportEditor'
import { useReportSources } from './useReportSources'

interface Props {
  userId: string
  isReviewed: boolean
  reportType: ListingType
}

export function NewReport(props: Props) {
  const searchParams = useSearchParams()
  const loadSources = useReportSources()
  const [report, setReport] = useState(() => ({ number: 1, sources: loadSources(searchParams) }))

  function startNext() {
    setReport({ number: report.number + 1, sources: loadSources(searchParams) })
  }

  return (
    <Suspense key={report.number} fallback={<AddReportSkeleton />}>
      <ReportEditor {...props} sources={report.sources} onCreated={startNext} />
    </Suspense>
  )
}
