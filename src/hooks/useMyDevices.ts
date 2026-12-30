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
import { type RouterOutput } from '@/types/trpc'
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
  const saved = isSignedIn ? toDevices(preferences) : browser.devices
  const devices = sortByName(mergeDevices(saved, waiting))
  const chosenDevice = findChosen(devices, chosenId)

  function chooseDevice(choice: Parameters<typeof setChosenId>[0]) {
    try {
      setChosenId(choice, { notifyOnError: false })
    } catch {
      // A browser without storage must not make saving the devices fail.
    }
  }

  async function loadAccountDevices() {
    try {
      return toDevices(await utils.userPreferences.get.ensureData())
    } catch (error) {
      toast.error(getErrorMessage(error, 'Your devices could not be loaded'))
      throw error
    }
  }

  function setIsStart(isStart: boolean) {
    if (!isSignedIn) return setIsStartHere(isStart, { notifyOnError: false })
    startMutation.mutate({ defaultToUserDevices: isStart })
  }

  const isAccountStart = isSignedIn === true && (saved.length > 0 || waiting.length === 0)
  const isStart = isAccountStart ? preferences?.defaultToUserDevices === true : isStartHere

  const isPending =
    !(isLoaded || isVisitor) ||
    !browser.isHydrated ||
    (isSignedIn === true && preferencesQuery.isPending)

  return {
    isSignedIn: isSignedIn === true,
    isPending,
    loadError: preferencesQuery.isLoadingError ? preferencesQuery.error : null,
    reload: () => void preferencesQuery.refetch(),
    /** What the server sent for everyone stays until an account turns out to have devices. */
    keepsServerRows: !isPending || (browser.isHydrated && browser.devices.length === 0),
    devices,
    /** The device whose results the pages show. It belongs to this browser, not to the account. */
    chosenDevice,
    chooseDevice: (deviceId: string) => chooseDevice(deviceId),
    isStart,
    setIsStart,
    startChipIds:
      isSignedIn && preferences?.defaultToUserSocs
        ? preferences.socPreferences.map((preference) => preference.socId)
        : NO_IDS,
    isSaving: saveMutation.isPending,
    save: async (next: MyDevice[], nextChosenId = chosenDevice?.id ?? chosenId) => {
      // While the list of the account is not loaded, `next` only holds what was just added.
      const isListUnknown = isSignedIn === true && !preferences
      const before = isListUnknown ? await loadAccountDevices() : saved
      const list = isListUnknown ? mergeDevices(before, next) : next
      if (isSignedIn) {
        await saveMutation.mutateAsync({ deviceIds: list.map((device) => device.id) })
        if (waiting.length > 0) browser.save([])
      } else {
        browser.save(list)
      }
      const nextChosen = findChosen(sortByName(list), nextChosenId)
      // A device chosen while the list was being saved stays chosen.
      chooseDevice((current) => (current === chosenId ? (nextChosen?.id ?? null) : current))
      const isFirst = before.length === 0 && list.length > 0
      if (isFirst && (waiting.length === 0 || isStart)) setIsStart(true)
    },
  }
}

type Preferences = RouterOutput['userPreferences']['get']

function toDevices(preferences: Preferences | undefined): MyDevice[] {
  return (preferences?.devicePreferences ?? []).map(({ device }) => ({
    id: device.id,
    name: brandedName(device),
  }))
}

function mergeDevices(devices: MyDevice[], others: MyDevice[]) {
  const ids = new Set(devices.map((device) => device.id))
  return [...devices, ...others.filter((device) => !ids.has(device.id))]
}

function sortByName(devices: MyDevice[]) {
  return devices.toSorted((a, b) => a.name.localeCompare(b.name))
}

function findChosen(devices: MyDevice[], chosenId: string | null) {
  return devices.find((device) => device.id === chosenId) ?? devices.at(0) ?? null
}

export type MyDevices = ReturnType<typeof useMyDevices>
