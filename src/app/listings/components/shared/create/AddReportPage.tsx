'use client'

import { useAuth } from '@clerk/nextjs'
import { usePathname } from 'next/navigation'
import { SignInPrompt } from '@/components/auth/SignInPrompt'
import { Button, EmptyState } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { AddReportForm } from './AddReportForm'
import { AddReportSkeleton } from './AddReportSkeleton'

/** Both addresses show this page, so changing the kind of report keeps what is filled in. */
export function AddReportPage() {
  const pathname = usePathname()
  const auth = useAuth()
  const viewerQuery = api.users.me.useQuery()

  // The queries start again once the session is known, which would drop what is filled in.
  if (!auth.isLoaded || viewerQuery.isPending) return <AddReportSkeleton />

  if (viewerQuery.isError) {
    return (
      <EmptyState title="Your account could not be loaded" className="py-24">
        <Button variant="secondary" onClick={() => void viewerQuery.refetch()}>
          Try again
        </Button>
      </EmptyState>
    )
  }

  if (!viewerQuery.data) {
    return (
      <SignInPrompt
        title="Sign in to add a report"
        detail="Your name is shown on the reports you add."
      />
    )
  }

  return (
    <AddReportForm
      userId={viewerQuery.data.id}
      reportType={pathname.startsWith(REPORT_KINDS.pc.path) ? 'pc' : 'handheld'}
    />
  )
}
