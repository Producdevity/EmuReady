import { useState } from 'react'
import { keys, omit } from 'remeda'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterInput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

type Preferences = RouterInput['userPreferences']['update']
export type Settings = Omit<Preferences, 'bio'>

/** The saved preferences, with changes shown before they are saved. */
export function usePreferences(type: 'general' | 'privacy') {
  const utils = api.useUtils()
  const query = api.userPreferences.get.useQuery()
  const [changes, setChanges] = useState<Preferences>({})

  const update = api.userPreferences.update.useMutation({
    scope: { id: 'user-preferences' },
    onSuccess: () => {
      trackEvent('preference_update', { preference_type: type })
      return utils.invalidate()
    },
    onError: (error, sent) => {
      setChanges((current) => omit(current, keys(sent)))
      toast.error(getErrorMessage(error, 'The setting could not be saved'))
    },
  })

  function change(next: Settings) {
    setChanges((current) => ({ ...current, ...next }))
    update.mutate(next)
  }

  return { query, preferences: query.data && { ...query.data, ...changes }, change }
}
