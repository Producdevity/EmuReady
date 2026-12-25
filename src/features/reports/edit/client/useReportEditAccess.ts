import { useUser } from '@clerk/nextjs'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'

export function useReportEditAccess(reportType: ListingType, reportId: string) {
  const { user } = useUser()
  const router = reportType === 'handheld' ? api.listings : api.pcListings
  const accessQuery = router.canEdit.useQuery(
    { id: reportId },
    { enabled: Boolean(user), refetchOnWindowFocus: true },
  )

  return user && !accessQuery.isError ? accessQuery.data : undefined
}
