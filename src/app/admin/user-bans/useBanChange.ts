import { api } from '@/lib/api'
import toast from '@/lib/toast'

export function useBanChange(message: string, onClose: () => void) {
  const utils = api.useUtils()

  return {
    onSuccess: async () => {
      toast.success(message)
      await Promise.all([
        utils.userBans.invalidate(),
        utils.users.invalidate(),
        utils.voteInvestigation.invalidate(),
      ])
      onClose()
    },
  }
}
