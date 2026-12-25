import { useState } from 'react'
import { omit } from 'remeda'
import { NOTIFICATION_LABELS } from '@/app/profile/notification-labels'
import { List, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'
import {
  isInAppEnabledByDefault,
  NOTIFICATION_CATEGORY_BY_TYPE,
} from '@/features/notifications/shared/notification-types'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { NotificationCategory, type NotificationType } from '@orm'

const GROUPS = [
  { category: NotificationCategory.ENGAGEMENT, title: 'Reports and comments' },
  { category: NotificationCategory.CONTENT, title: 'New content' },
  { category: NotificationCategory.SYSTEM, title: 'EmuReady' },
  { category: NotificationCategory.MODERATION, title: 'Moderation' },
]

export function NotificationSettings() {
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

  if (itemsQuery.isPending || savedQuery.isPending) return <ListSkeleton rows={6} />
  if (!itemsQuery.data || !savedQuery.data) {
    return (
      <LoadError
        title="The notification settings could not be loaded"
        isRetrying={itemsQuery.isRefetching || savedQuery.isRefetching}
        onRetry={() => {
          void itemsQuery.refetch()
          void savedQuery.refetch()
        }}
      />
    )
  }

  const items = itemsQuery.data
  const saved = new Map(savedQuery.data.map((item) => [item.type, item.inAppEnabled]))

  function isEnabled(type: NotificationType) {
    return changes[type] ?? saved.get(type) ?? isInAppEnabledByDefault(type)
  }

  function change(types: NotificationType[], inAppEnabled: boolean) {
    setChanges((current) => ({
      ...current,
      ...Object.fromEntries(types.map((type) => [type, inAppEnabled])),
    }))
    update.mutate({ types, inAppEnabled })
  }

  return (
    <div className="space-y-7">
      <List>
        <SwitchRow
          label="All notifications"
          detail="Turns everything below on or off"
          checked={items.some((item) => isEnabled(item.type))}
          onChange={(checked) =>
            change(
              items.map((item) => item.type),
              checked,
            )
          }
        />
      </List>
      {GROUPS.map((group) => (
        <Section key={group.category} title={group.title}>
          <List>
            {items
              .filter((item) => NOTIFICATION_CATEGORY_BY_TYPE[item.type] === group.category)
              .map((item) => (
                <SwitchRow
                  key={item.type}
                  label={NOTIFICATION_LABELS[item.type] ?? item.label}
                  checked={isEnabled(item.type)}
                  onChange={(checked) => change([item.type], checked)}
                />
              ))}
          </List>
        </Section>
      ))}
    </div>
  )
}
