import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'

interface Params {
  reportType: ListingType
  reportId: string
  onClose: () => void
  onSuccess?: () => void
}

/** What loading and saving have in common for both report kinds. */
export function useReportEdit(params: Params) {
  const utils = api.useUtils()
  const { label } = REPORT_KINDS[params.reportType]
  const cache = params.reportType === 'handheld' ? utils.listings : utils.pcListings

  return {
    title: `Edit ${label}`,
    // Every opening starts from the saved report, so nothing is cached between two edits.
    loadOptions: { gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false },
    saveOptions: {
      onSuccess: () => {
        toast.success(`${label} updated`)
        params.onClose()
        params.onSuccess?.()
      },
      onError: (error: { message: string }) => {
        toast.error(error.message)
        void cache.canEdit.invalidate({ id: params.reportId })
      },
    },
  }
}
