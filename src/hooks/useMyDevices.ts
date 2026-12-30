import { useUser } from '@clerk/nextjs'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { type MyDevice, useBrowserDevices } from '@/hooks/useBrowserDevices'
import { useIsVisitor } from '@/hooks/useIsVisitor'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import getErrorMessage from '@/utils/getErrorMessage'
import { brandedName } from '@/utils/hardware-label'

export type { MyDevice }

const ChosenIdSchema = z.uuid().nullable()
const NO_IDS: string[] = []

export function useMyDevices() {
  const { isLoaded, isSignedIn, user } = useUser()
  const isVisitor = useIsVisitor()
  const utils = api.useUtils()
  const preferencesQuery = api.userPreferences.get.useQuery(undefined, {
    enabled: isSignedIn === true,
  })
  const browser = useBrowserDevices()
  const waiting = browser.waitingFor(user?.id)
  const [isStartHere, setIsStartHere] = useLocalStorage(
    storageKeys.reportFilters.usesMyDevice,
    true,
    BooleanPreferenceSchema,
  )
  const [chosenId, setChosenId] = useLocalStorage(
    storageKeys.reportFilters.chosenDevice,
    null,
    ChosenIdSchema,
  )
  const saveMutation = api.userPreferences.bulkUpdateDevices.useMutation({
    scope: { id: 'hardware-preferences' },
    onSuccess: (devicePreferences) => {
      utils.userPreferences.get.setData(undefined, (current) =>
        current ? { ...current, devicePreferences } : current,
      )
      trackEvent('preference_update', { preference_type: 'device' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const startMutation = api.userPreferences.update.useMutation({
    scope: { id: 'user-preferences' },
    onMutate: ({ defaultToUserDevices }) =>
      utils.userPreferences.get.setData(undefined, (current) =>
        current && defaultToUserDevices !== undefined
          ? { ...current, defaultToUserDevices }
          : current,
      ),
    onError: (error) => {
      toast.error(getErrorMessage(error))
      return utils.userPreferences.get.invalidate()
    },
  })

  const preferences = preferencesQuery.data
  const saved = (preferences?.devicePreferences ?? []).map(({ device }) => ({
    id: device.id,
    name: brandedName(device),
  }))
  const savedIds = new Set(saved.map((device) => device.id))
  const devices = sortByName(
    isSignedIn
      ? [...saved, ...waiting.filter((device) => !savedIds.has(device.id))]
      : browser.devices,
  )
  const chosenDevice = findChosen(devices, chosenId)

  function chooseDevice(deviceId: string | null) {
    try {
      setChosenId(deviceId, { notifyOnError: false })
    } catch {
      // A browser without storage must not make saving the devices fail.
    }
  }

  function setIsStart(isStart: boolean) {
    if (!isSignedIn) return setIsStartHere(isStart, { notifyOnError: false })
    startMutation.mutate({ defaultToUserDevices: isStart })
  }

  const isPending =
    !(isLoaded || isVisitor) ||
    !browser.isHydrated ||
    (isSignedIn === true && preferencesQuery.isPending)

  return {
    isSignedIn: isSignedIn === true,
    isPending,
    /** What the server sent for everyone stays until an account turns out to have devices. */
    keepsServerRows: !isPending || (browser.isHydrated && browser.devices.length === 0),
    devices,
    /** The device whose results the pages show. It belongs to this browser, not to the account. */
    chosenDevice,
    chooseDevice,
    isStart:
      isSignedIn && (saved.length > 0 || waiting.length === 0)
        ? preferences?.defaultToUserDevices === true
        : isStartHere,
    setIsStart,
    startChipIds:
      isSignedIn && preferences?.defaultToUserSocs
        ? preferences.socPreferences.map((preference) => preference.socId)
        : NO_IDS,
    isSaving: saveMutation.isPending,
    save: async (next: MyDevice[], nextChosenId = chosenDevice?.id ?? null) => {
      if (isSignedIn) {
        await saveMutation.mutateAsync({ deviceIds: next.map((device) => device.id) })
        if (waiting.length > 0) browser.save([])
      } else {
        browser.save(next)
      }
      chooseDevice(findChosen(sortByName(next), nextChosenId)?.id ?? null)
      if (devices.length === 0 && next.length > 0) setIsStart(true)
    },
  }
}

function sortByName(devices: MyDevice[]) {
  return devices.toSorted((a, b) => a.name.localeCompare(b.name))
}

function findChosen(devices: MyDevice[], chosenId: string | null) {
  return devices.find((device) => device.id === chosenId) ?? devices.at(0) ?? null
}

export type MyDevices = ReturnType<typeof useMyDevices>
