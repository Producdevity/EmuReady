import { type Metadata } from 'next'
import { Suspense } from 'react'
import { AddReportSkeleton } from '@/app/listings/components/shared/create/AddReportSkeleton'
import { type ListingType } from '@/schemas/common'
import { EditReportContent } from './EditReportContent'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

export const editReportMetadata: Metadata = {
  title: 'Edit report',
  robots: { index: false },
}

export function EditReportPage(props: Props) {
  return (
    <Suspense fallback={<AddReportSkeleton />}>
      <EditReportContent {...props} />
    </Suspense>
  )
}
