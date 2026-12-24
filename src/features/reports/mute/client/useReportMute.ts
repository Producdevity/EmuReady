import { useUser } from '@clerk/nextjs'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'

export function useReportMute(reportType: ListingType, reportId: string) {
  const { user } = useUser()
  const utils = api.useUtils()
  const target = { kind: reportType, reportId }
  const muteQuery = api.reportMute.get.useQuery(target, { enabled: Boolean(user) })

  const muteMutation = api.reportMute.set.useMutation({
    onMutate: () => utils.reportMute.get.cancel(target),
    onSuccess: (state) => {
      utils.reportMute.get.setData(target, state)
      toast.success(state.muted ? 'Notifications muted' : 'Notifications unmuted')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const isMuted = muteMutation.isPending
    ? muteMutation.variables.muted
    : (muteQuery.data?.muted ?? false)

  return {
    canMute: Boolean(user) && (muteQuery.data?.canMute ?? false),
    isMuted,
    isSaving: muteMutation.isPending,
    toggle: () => muteMutation.mutate({ ...target, muted: !isMuted }),
  }
}
