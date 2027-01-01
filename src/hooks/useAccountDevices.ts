import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

type Preferences = RouterOutput['userPreferences']['get']

/** Adds and removes single devices, so what was added elsewhere in the meantime stays. */
export function useAccountDevices() {
  const utils = api.useUtils()
  const options = { scope: { id: 'user-preferences' }, onError: handleError }
  const addMutation = api.userPreferences.addDevices.useMutation(options)
  const removeMutation = api.userPreferences.removeDevice.useMutation(options)

  function handleError(error: unknown) {
    if (!isTRPCNotFoundError(error)) {
      toast.error(getErrorMessage(error, 'Your devices could not be saved'))
    }
    return utils.userPreferences.get.invalidate()
  }

  function show(change: (current: Preferences) => Preferences) {
    utils.userPreferences.get.setData(undefined, (current) => current && change(current))
    trackEvent('preference_update', { preference_type: 'device' })
    void utils.userPreferences.get.invalidate()
  }

  return {
    isSaving: addMutation.isPending || removeMutation.isPending,
    add: async (input: RouterInput['userPreferences']['addDevices']) => {
      const added = await addMutation.mutateAsync(input)
      show((current) => ({ ...current, ...added }))
    },
    remove: async (deviceId: string) => {
      try {
        await removeMutation.mutateAsync({ deviceId })
      } catch (error) {
        // Someone who already removed it elsewhere has what they asked for.
        if (!isTRPCNotFoundError(error)) throw error
      }
      show((current) => ({
        ...current,
        devicePreferences: current.devicePreferences.filter((own) => own.deviceId !== deviceId),
      }))
    },
  }
}
