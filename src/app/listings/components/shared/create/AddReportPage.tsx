'use client'

import { useAuth } from '@clerk/nextjs'
import { usePathname, useSearchParams } from 'next/navigation'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { LoadError } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { AddReportSkeleton } from './AddReportSkeleton'
import { NewReport } from './NewReport'
import { getIdsKey } from './report-link'
import { useLinkArrivals } from './useLinkArrivals'

export function AddReportPage() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const auth = useAuth()
  const viewerQuery = api.users.me.useQuery()
  const linkArrivals = useLinkArrivals()

  // The queries start again once the session is known, which would drop what is filled in.
  if (!auth.isLoaded || viewerQuery.isPending) return <AddReportSkeleton />

  if (viewerQuery.isError && !viewerQuery.data) {
    return (
      <LoadError
        title="Your account could not be loaded"
        error={viewerQuery.error}
        onRetry={() => viewerQuery.refetch()}
        isRetrying={viewerQuery.isRefetching}
        className="py-24"
      />
    )
  }

  if (!viewerQuery.data) {
    return <SignedOutPage title="Add report" detail="Sign in to add a report" />
  }

  return (
    <NewReport
      key={`${linkArrivals}:${getIdsKey(searchParams)}`}
      userId={viewerQuery.data.id}
      isReviewed={!roleIncludesRole(viewerQuery.data.role, Role.AUTHOR)}
      reportType={pathname.startsWith(REPORT_KINDS.pc.path) ? 'pc' : 'handheld'}
    />
  )
}
