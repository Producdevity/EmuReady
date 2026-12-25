'use client'

import { useUser } from '@clerk/nextjs'
import { AddReportSkeleton } from '@/app/listings/components/shared/create/AddReportSkeleton'
import { ReportLoadError } from '@/app/listings/components/shared/ReportLoadError'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { EditHandheldReport } from './EditHandheldReport'
import { EditPcReport } from './EditPcReport'

interface Props {
  reportType: ListingType
  reportId: string
}

export function EditReport(props: Props) {
  const clerkUser = useUser()
  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const accessQuery = router.canEdit.useQuery(
    { id: props.reportId },
    { enabled: Boolean(clerkUser.user), refetchOnWindowFocus: true },
  )

  if (clerkUser.isLoaded && !clerkUser.user) {
    return <SignedOutPage title="Edit report" detail="Sign in to edit a report" />
  }

  if (accessQuery.data) {
    const EditReportOfKind = props.reportType === 'handheld' ? EditHandheldReport : EditPcReport
    return <EditReportOfKind reportId={props.reportId} access={accessQuery.data} />
  }

  if (!accessQuery.isError) return <AddReportSkeleton />

  return (
    <ReportLoadError
      reportType={props.reportType}
      reportId={props.reportId}
      message={accessQuery.error.message}
    />
  )
}
