'use client'

import { Bell, Filter } from 'lucide-react'
import {
  isInAppEnabledByDefault,
  NOTIFICATION_CATEGORY_BY_TYPE,
  NOTIFICATION_CATEGORY_DETAILS,
} from '@/features/notifications/shared/notification-types'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { type NotificationType } from '@orm'
import PreferenceRow from './PreferenceRow'
import SettingsSection from './SettingsSection'

type NotificationPreferencesData = RouterOutput['notifications']['getPreferences']
type UserPreferencesData = RouterOutput['userPreferences']['get']

interface Props {
  notificationPreferencesQuery: {
    data?: NotificationPreferencesData
    isPending: boolean
    error?: unknown
  }
  preferencesQuery: {
    data?: UserPreferencesData
    isPending: boolean
    error?: unknown
  }
}

type NotificationPreferenceItems = RouterOutput['notifications']['getPreferenceItems']

function buildSections(items: NotificationPreferenceItems) {
  return NOTIFICATION_CATEGORY_DETAILS.map((details) => ({
    ...details,
    items: items.filter((item) => NOTIFICATION_CATEGORY_BY_TYPE[item.type] === details.category),
  })).filter((section) => section.items.length > 0)
}

function NotificationPreferences(props: Props) {
  const utils = api.useUtils()
  const itemsQuery = api.notifications.getPreferenceItems.useQuery()

  const updateSinglePreference = api.notifications.updatePreference.useMutation({
    onSuccess: () => {
      utils.notifications.getPreferences.invalidate().catch(console.error)
      toast.success('Notification preference updated!')
    },
    onError: (error) => {
      toast.error(`Failed to update preference: ${getErrorMessage(error)}`)
    },
  })

  const bulkUpdatePreferences = api.notifications.bulkUpdatePreferences.useMutation({
    onSuccess: () => {
      utils.notifications.getPreferences.invalidate().catch(console.error)
      toast.success('All notification preferences updated!')
    },
    onError: (error) => {
      toast.error(`Failed to update preferences: ${getErrorMessage(error)}`)
    },
  })

  const updateUserPreferences = api.userPreferences.update.useMutation({
    onSuccess: () => {
      utils.userPreferences.get.invalidate().catch(console.error)
      toast.success('Preference updated!')
    },
    onError: (error) => {
      toast.error(`Failed to update preference: ${getErrorMessage(error)}`)
    },
  })

  function isEnabled(type: NotificationType): boolean {
    return (
      props.notificationPreferencesQuery.data?.find((p) => p.type === type)?.inAppEnabled ??
      isInAppEnabledByDefault(type)
    )
  }

  if (props.notificationPreferencesQuery.isPending || itemsQuery.isPending) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-4" />
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex justify-between items-center">
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-32" />
                <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-12" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const loadError = itemsQuery.error ?? props.notificationPreferencesQuery.error
  if (loadError) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600 dark:text-red-400">
          Failed to load notification preferences: {getErrorMessage(loadError)}
        </p>
      </div>
    )
  }

  const items = itemsQuery.data ?? []
  const sections = buildSections(items)
  const allEnabled = items.every((item) => isEnabled(item.type))
  const isMutating = updateSinglePreference.isPending || bulkUpdatePreferences.isPending

  return (
    <div className="space-y-6">
      {props.preferencesQuery.data && (
        <SettingsSection
          title="Device & SoC Alerts"
          description="Get notified when new reports match your hardware preferences"
          icon={<Filter className="w-6 h-6" />}
          delay={0}
        >
          <PreferenceRow
            label="Notify on New Reports"
            description="Get notified when new compatibility reports match your preferred devices and SoCs"
            checked={props.preferencesQuery.data.notifyOnNewListings}
            onChange={(value) => updateUserPreferences.mutate({ notifyOnNewListings: value })}
            disabled={updateUserPreferences.isPending}
          />
        </SettingsSection>
      )}

      <SettingsSection
        title="General"
        description="Turn all notifications on or off at once"
        icon={<Bell className="w-6 h-6" />}
        delay={0.05}
      >
        <PreferenceRow
          label="All Notifications"
          description="Applies to every notification type below"
          checked={allEnabled}
          onChange={(value) =>
            bulkUpdatePreferences.mutate({
              types: items.map((item) => item.type),
              inAppEnabled: value,
            })
          }
          disabled={isMutating}
        />
      </SettingsSection>

      {sections.map((section, index) => (
        <SettingsSection
          key={section.category}
          title={section.title}
          description={section.description}
          icon={<Bell className="w-6 h-6" />}
          delay={(index + 2) * 0.05}
        >
          <div className="space-y-4">
            {section.items.map((item) => (
              <PreferenceRow
                key={item.type}
                label={item.label}
                description={item.description}
                checked={isEnabled(item.type)}
                onChange={(value) =>
                  updateSinglePreference.mutate({ type: item.type, inAppEnabled: value })
                }
                disabled={isMutating}
              />
            ))}
          </div>
        </SettingsSection>
      ))}
    </div>
  )
}

export default NotificationPreferences
