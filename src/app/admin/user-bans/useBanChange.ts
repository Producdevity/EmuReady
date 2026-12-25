import { api } from '@/lib/api'
import toast from '@/lib/toast'

/** What follows after a ban was lifted or archived. */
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
