'use client'

import { Skeleton } from '@/components/ui/Skeleton'
import { type ReportPreview } from './report-preview'
import { ReportHeadingLayout } from './ReportHeadingLayout'
import { ReportVerdict } from './ReportVerdict'

interface Props {
  preview?: ReportPreview
}

export function ReportDetailSkeleton(props: Props) {
  const { preview } = props

  return (
    <div aria-busy="true" className="page-width pt-5 pb-16 desk:pt-7">
      <output className="sr-only">Loading...</output>
      <div className="grid gap-9 desk:grid-cols-[minmax(0,26.25rem)_minmax(0,1fr)] desk:gap-8">
        <div className="space-y-4">
          {preview ? (
            <>
              <ReportHeadingLayout {...preview}>
                <Skeleton className="h-8 w-40" />
              </ReportHeadingLayout>
              <ReportVerdict
                performance={preview.performance}
                hardwareName={preview.hardwareName}
                hardwareDetail={<Skeleton className="h-5 w-44" />}
                ownHardwareText={null}
              />
            </>
          ) : (
            <>
              <div className="mb-5 flex items-center gap-4.5">
                <Skeleton className="aspect-3/4 w-19 rounded-md" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-48 max-w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
              <Skeleton className="h-48 rounded-card" />
            </>
          )}
          <Skeleton className="h-48 rounded-card" />
          <Skeleton className="h-36 rounded-card" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-44 rounded-card" />
          <Skeleton className="mt-10 h-8 w-52" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      </div>
    </div>
  )
}
