import { useState } from 'react'
import { omit } from 'remeda'
import { isInAppEnabledByDefault } from '@/features/notifications/shared/notification-types'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { type NotificationType } from '@orm'

/** Which notifications are on, with changes shown before they are saved. */
export function useNotificationPreferences() {
  const utils = api.useUtils()
  const itemsQuery = api.notifications.getPreferenceItems.useQuery()
  const savedQuery = api.notifications.getPreferences.useQuery()
  const [changes, setChanges] = useState<Partial<Record<NotificationType, boolean>>>({})

  const update = api.notifications.bulkUpdatePreferences.useMutation({
    scope: { id: 'notification-preferences' },
    onSuccess: () => utils.notifications.getPreferences.invalidate(),
    onError: (error, sent) => {
      setChanges((current) => omit(current, sent.types))
      toast.error(getErrorMessage(error, 'The setting could not be saved'))
    },
  })

  const saved = new Map(savedQuery.data?.map((item) => [item.type, item.inAppEnabled]))
  const isLoaded = Boolean(itemsQuery.data && savedQuery.data)

  return {
    isPending: itemsQuery.isPending || savedQuery.isPending,
    error: itemsQuery.error ?? savedQuery.error,
    isRetrying: itemsQuery.isRefetching || savedQuery.isRefetching,
    retry: () => {
      void itemsQuery.refetch()
      void savedQuery.refetch()
    },
    /** The types this user can turn on and off. */
    types: isLoaded ? itemsQuery.data?.map((item) => item.type) : undefined,
    isEnabled: (type: NotificationType) =>
      changes[type] ?? saved.get(type) ?? isInAppEnabledByDefault(type),
    change: (types: NotificationType[], inAppEnabled: boolean) => {
      if (types.length === 0) return
      setChanges((current) => ({
        ...current,
        ...Object.fromEntries(types.map((type) => [type, inAppEnabled])),
      }))
      update.mutate({ types, inAppEnabled })
    },
  }
}
