'use client'

import { useUser } from '@clerk/nextjs'
import { useEffect, useRef } from 'react'
import storageKeys from '@/data/storageKeys'
import { useBrowserDevices } from '@/hooks/useBrowserDevices'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { api } from '@/lib/api'
import { BooleanPreferenceSchema } from '@/schemas/preferences'

/** Moves the devices chosen before signing in to the account. After an error the next visit tries again. */
export function BrowserDevicesToAccount() {
  const userId = useUser().user?.id
  const utils = api.useUtils()
  const { waitingFor, reserveFor, remove } = useBrowserDevices()
  const [startsWithDevices] = useLocalStorage(
    storageKeys.reportFilters.usesMyDevice,
    true,
    BooleanPreferenceSchema,
  )
  const waiting = waitingFor(userId)
  const hasTried = useRef(false)
  const { isSuccess: isAccountReady } = api.userPreferences.get.useQuery(undefined, {
    enabled: waiting.length > 0,
  })
  const { mutate: addDevices } = api.userPreferences.addDevices.useMutation({
    scope: { id: 'user-preferences' },
    onSuccess: (added, { deviceIds }) => {
      utils.userPreferences.get.setData(undefined, (current) => current && { ...current, ...added })
      remove(deviceIds)
    },
  })

  useEffect(() => {
    if (!userId || !isAccountReady || waiting.length === 0 || hasTried.current) return
    hasTried.current = true
    if (!reserveFor(userId)) return
    addDevices({ deviceIds: waiting.map((device) => device.id), startsWithDevices })
  }, [userId, isAccountReady, waiting, startsWithDevices, reserveFor, addDevices])

  return null
}
