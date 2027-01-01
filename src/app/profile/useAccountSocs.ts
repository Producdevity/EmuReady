import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

/** Adds and removes single chips, so what was added elsewhere in the meantime stays. */
export function useAccountSocs() {
  const utils = api.useUtils()
  const options = {
    scope: { id: 'user-preferences' },
    onSuccess: (socPreferences: RouterOutput['userPreferences']['addSoc']) => {
      utils.userPreferences.get.setData(
        undefined,
        (current) => current && { ...current, socPreferences },
      )
      trackEvent('preference_update', { preference_type: 'soc' })
      void utils.userPreferences.get.invalidate()
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, 'Your chips could not be saved'))
      return utils.userPreferences.get.invalidate()
    },
  }
  const addMutation = api.userPreferences.addSoc.useMutation(options)
  const removeMutation = api.userPreferences.removeSoc.useMutation(options)

  return {
    add: (socId: string) => addMutation.mutateAsync({ socId }),
    remove: (socId: string) => removeMutation.mutateAsync({ socId }),
  }
}
