import { useUser } from '@clerk/nextjs'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { useIsVisitor } from '@/hooks/useIsVisitor'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { brandedName } from '@/utils/hardware-label'

const MyDevicesSchema = z.array(z.object({ id: z.uuid(), name: z.string() }))
export type MyDevice = z.output<typeof MyDevicesSchema>[number]

const ChosenIdSchema = z.uuid().nullable()
const NO_DEVICES: MyDevice[] = []
const NO_IDS: string[] = []

export function useMyDevices() {
  const { isLoaded, isSignedIn } = useUser()
  const isVisitor = useIsVisitor()
  const utils = api.useUtils()
  const preferencesQuery = api.userPreferences.get.useQuery(undefined, {
    enabled: isSignedIn === true,
  })
  const [stored, setStored, isHydrated] = useLocalStorage(
    storageKeys.reportFilters.myDevices,
    NO_DEVICES,
    MyDevicesSchema,
  )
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
  const devices = sortByName(isSignedIn ? toDevices(preferences) : stored)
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

  const isPending =
    !(isLoaded || isVisitor) || !isHydrated || (isSignedIn === true && preferencesQuery.isPending)

  return {
    isSignedIn: isSignedIn === true,
    isPending,
    loadError: preferencesQuery.isLoadingError ? preferencesQuery.error : null,
    reload: () => void preferencesQuery.refetch(),
    /** What the server sent for everyone stays until an account turns out to have devices. */
    keepsServerRows: !isPending || (isHydrated && stored.length === 0),
    devices,
    /** The device whose results the pages show. It belongs to this browser, not to the account. */
    chosenDevice,
    chooseDevice: (deviceId: string) => chooseDevice(deviceId),
    isStart: isSignedIn ? preferences?.defaultToUserDevices === true : isStartHere,
    setIsStart,
    startChipIds:
      isSignedIn && preferences?.defaultToUserSocs
        ? preferences.socPreferences.map((preference) => preference.socId)
        : NO_IDS,
    isSaving: saveMutation.isPending,
    save: async (next: MyDevice[], nextChosenId = chosenDevice?.id ?? chosenId) => {
      // While the list of the account is not loaded, `next` only holds what was just added.
      const isListUnknown = isSignedIn === true && !preferences
      const before = isListUnknown ? await loadAccountDevices() : devices
      const list = isListUnknown ? mergeDevices(before, next) : next
      if (isSignedIn) {
        await saveMutation.mutateAsync({ deviceIds: list.map((device) => device.id) })
      } else {
        setStored(list)
      }
      const nextChosen = findChosen(sortByName(list), nextChosenId)
      // A device chosen while the list was being saved stays chosen.
      chooseDevice((current) => (current === chosenId ? (nextChosen?.id ?? null) : current))
      if (before.length === 0 && list.length > 0) setIsStart(true)
    },
  }
}

type Preferences = RouterOutput['userPreferences']['get']

function toDevices(preferences: Preferences | undefined): MyDevice[] {
  if (!preferences) return NO_DEVICES
  return preferences.devicePreferences.map(({ device }) => ({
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
