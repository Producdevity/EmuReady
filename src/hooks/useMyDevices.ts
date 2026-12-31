import { useUser } from '@clerk/nextjs'
import { useMutation } from '@tanstack/react-query'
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
  // One change after the other, each on the list the account has at that moment.
  const accountMutation = useMutation({
    scope: { id: 'hardware-preferences' },
    mutationFn: async (change: DeviceChange) => {
      const { devicePreferences } = await utils.client.userPreferences.get.query()
      const before = devicePreferences.map((preference) => preference.deviceId)
      const others = before.filter((id) => id !== change.device.id)
      const deviceIds = change.isAdded ? [...others, change.device.id] : others
      const saved = await utils.client.userPreferences.bulkUpdateDevices.mutate({ deviceIds })
      utils.userPreferences.get.setData(
        undefined,
        (current) => current && { ...current, devicePreferences: saved },
      )
      return { isFirst: before.length === 0 && saved.length > 0 }
    },
    onSuccess: () => trackEvent('preference_update', { preference_type: 'device' }),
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
  const stillWaiting = waiting.filter(({ id }) => !saved.some((device) => device.id === id))
  const devices = sortByName([...saved, ...stillWaiting])
  const chosenDevice = findChosen(devices, chosenId)

  function chooseDevice(choice: Parameters<typeof setChosenId>[0]) {
    try {
      setChosenId(choice, { notifyOnError: false })
    } catch {
      // A browser without storage must not make saving the devices fail.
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

  function changeInBrowser(change: DeviceChange) {
    browser.change((current) => withChange(current, change))
    return { isFirst: change.isAdded && devices.length === 0 }
  }

  async function changeInAccount(change: DeviceChange) {
    const { isFirst } = await accountMutation.mutateAsync(change)
    // The device was just added or removed, so it no longer waits for the account.
    if (waiting.some((device) => device.id === change.device.id)) {
      browser.change((current) => withChange(current, { ...change, isAdded: false }))
    }
    return { isFirst: isFirst && (waiting.length === 0 || isStart) }
  }

  async function changeDevices(change: DeviceChange, nextChosenId: string | null) {
    if (isPending || preferencesQuery.isLoadingError) throw new Error('The devices are not loaded')
    chooseDevice(nextChosenId)
    try {
      const { isFirst } = isSignedIn ? await changeInAccount(change) : changeInBrowser(change)
      if (isFirst) setIsStart(true)
    } catch (error) {
      chooseDevice((current) => (current === nextChosenId ? chosenId : current))
      throw error
    }
  }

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
    isSaving: accountMutation.isPending,
    add: (device: MyDevice, options?: { isChosen: boolean }) =>
      changeDevices(
        { device, isAdded: true },
        options?.isChosen ? device.id : (chosenDevice?.id ?? chosenId ?? device.id),
      ),
    remove: (device: MyDevice) => {
      const others = devices.filter((own) => own.id !== device.id)
      return changeDevices(
        { device, isAdded: false },
        findChosen(others, chosenDevice?.id ?? chosenId)?.id ?? null,
      )
    },
  }
}

interface DeviceChange {
  device: MyDevice
  isAdded: boolean
}

type Preferences = RouterOutput['userPreferences']['get']

function toDevices(preferences: Preferences | undefined): MyDevice[] {
  return (preferences?.devicePreferences ?? []).map(({ device }) => ({
    id: device.id,
    name: brandedName(device),
  }))
}

function withChange(devices: MyDevice[], { device, isAdded }: DeviceChange) {
  const others = devices.filter((own) => own.id !== device.id)
  return isAdded ? [...others, device] : others
}

function sortByName(devices: MyDevice[]) {
  return devices.toSorted((a, b) => a.name.localeCompare(b.name))
}

function findChosen(devices: MyDevice[], chosenId: string | null) {
  return devices.find((device) => device.id === chosenId) ?? devices.at(0) ?? null
}

export type MyDevices = ReturnType<typeof useMyDevices>
