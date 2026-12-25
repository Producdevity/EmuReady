import { type Metadata } from 'next'
import { Suspense } from 'react'
import { type ListingType } from '@/schemas/common'
import { ReportAddedContent } from './ReportAddedContent'
import { ReportAddedSkeleton } from './ReportAddedSkeleton'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

export const reportAddedMetadata: Metadata = {
  title: 'Report submitted',
  robots: { index: false },
}

export function ReportAddedPage(props: Props) {
  return (
    <Suspense fallback={<ReportAddedSkeleton />}>
      <ReportAddedContent {...props} />
    </Suspense>
  )
}
