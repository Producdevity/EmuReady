import { useUser } from '@clerk/nextjs'
import { useRef } from 'react'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { useAccountDevices } from '@/hooks/useAccountDevices'
import { type MyDevice, useBrowserDevices } from '@/hooks/useBrowserDevices'
import { useIsVisitor } from '@/hooks/useIsVisitor'
import { useLocalStorage } from '@/hooks/useLocalStorage'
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
  const accountDevices = useAccountDevices()
  const isBusy = useRef(false)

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
    },
    onSettled: () => utils.userPreferences.get.invalidate(),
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

  async function change(next: MyDevice[], nextChosenId: string | null, save: () => Promise<void>) {
    if (preferencesQuery.isLoadingError) {
      toast.error('Your devices could not be loaded')
      return void preferencesQuery.refetch()
    }
    if (isPending || isBusy.current) return
    isBusy.current = true
    await save().finally(() => {
      isBusy.current = false
    })
    const nextChosen = findChosen(sortByName(next), nextChosenId)
    // A device chosen while the list was being saved stays chosen.
    chooseDevice((current) => (current === chosenId ? (nextChosen?.id ?? null) : current))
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
    isSaving: accountDevices.isSaving,
    add: (device: MyDevice, nextChosenId = chosenDevice?.id ?? device.id) =>
      change([...devices, device], nextChosenId, async () => {
        if (isSignedIn) {
          const waitingIds = waiting.map(({ id }) => id)
          await accountDevices.add({
            deviceIds: [...waitingIds, device.id],
            startsWithDevices: waiting.length === 0 || isStart,
          })
          if (waiting.length > 0) browser.remove(waitingIds)
        } else {
          browser.add(device)
          if (devices.length === 0) setIsStart(true)
        }
      }),
    remove: (deviceId: string) =>
      change(
        devices.filter(({ id }) => id !== deviceId),
        chosenDevice?.id ?? null,
        async () => {
          if (!isSignedIn || waiting.length > 0) browser.remove([deviceId])
          if (isSignedIn) await accountDevices.remove(deviceId)
        },
      ),
  }
}

type Preferences = RouterOutput['userPreferences']['get']

function toDevices(preferences: Preferences | undefined): MyDevice[] {
  return (preferences?.devicePreferences ?? []).map(({ device }) => ({
    id: device.id,
    name: brandedName(device),
  }))
}

function sortByName(devices: MyDevice[]) {
  return devices.toSorted((a, b) => a.name.localeCompare(b.name))
}

function findChosen(devices: MyDevice[], chosenId: string | null) {
  return devices.find((device) => device.id === chosenId) ?? devices.at(0) ?? null
}

export type MyDevices = ReturnType<typeof useMyDevices>
