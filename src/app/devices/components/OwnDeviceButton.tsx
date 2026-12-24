'use client'

import { useUser } from '@clerk/nextjs'
import { Check, Plus } from 'lucide-react'
import { Button } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  deviceId: string
}

export function OwnDeviceButton(props: Props) {
  const { isSignedIn } = useUser()
  const utils = api.useUtils()
  const preferencesQuery = api.userPreferences.get.useQuery(undefined, {
    enabled: isSignedIn === true,
  })
  const saveDevices = api.userPreferences.bulkUpdateDevices.useMutation({
    scope: { id: 'hardware-preferences' },
    onSuccess: (devicePreferences) => {
      utils.userPreferences.get.setData(undefined, (current) =>
        current ? { ...current, devicePreferences } : current,
      )
      trackEvent('preference_update', { preference_type: 'device' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  if (!isSignedIn || !preferencesQuery.data) return null

  const ownIds = preferencesQuery.data.devicePreferences.map((preference) => preference.deviceId)
  const isOwn = ownIds.includes(props.deviceId)

  return (
    <Button
      variant="secondary"
      size="sm"
      icon={isOwn ? Check : Plus}
      aria-pressed={isOwn}
      isLoading={saveDevices.isPending}
      onClick={() =>
        saveDevices.mutate({
          deviceIds: isOwn
            ? ownIds.filter((id) => id !== props.deviceId)
            : [...ownIds, props.deviceId],
        })
      }
    >
      My device
    </Button>
  )
}
