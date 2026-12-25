import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { useRefreshReportLists } from '@/hooks/useRefreshReportLists'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'

export function useReportEdit(reportType: ListingType, reportId: string) {
  const router = useRouter()
  const [isLeaving, startLeaving] = useTransition()
  const utils = api.useUtils()
  const refreshLists = useRefreshReportLists()
  const cache = reportType === 'handheld' ? utils.listings : utils.pcListings

  return {
    isLeaving,
    // Every edit starts from the saved report, so nothing is cached between two edits.
    loadOptions: { gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false },
    saveOptions: {
      onSuccess: () => {
        toast.success(`${REPORT_KINDS[reportType].label} updated`)
        void cache.byId.invalidate({ id: reportId })
        void refreshLists()
        startLeaving(() => router.push(reportHref(reportType, reportId)))
      },
      onError: (error: { message: string }) => {
        toast.error(error.message)
        void cache.canEdit.invalidate({ id: reportId })
      },
    },
  }
}
