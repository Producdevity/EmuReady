'use client'

import { Suspense } from 'react'
import { DownloadsPageContent } from '@/app/downloads/components/DownloadsPageContent'
import { PageSkeletonLoading } from '@/components/ui'

export default function DownloadsPage() {
  return (
    <Suspense fallback={<PageSkeletonLoading />}>
      <DownloadsPageContent />
    </Suspense>
  )
}
