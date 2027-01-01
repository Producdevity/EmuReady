import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'

const MyDevicesSchema = z.array(z.object({ id: z.uuid(), name: z.string() }))
export type MyDevice = z.output<typeof MyDevicesSchema>[number]

const AccountIdSchema = z.string().nullable()
const NO_DEVICES: MyDevice[] = []

/** The devices someone chose in this browser while signed out. */
export function useBrowserDevices() {
  const [devices, setDevices, isHydrated] = useLocalStorage(
    storageKeys.reportFilters.myDevices,
    NO_DEVICES,
    MyDevicesSchema,
  )
  const [accountId, setAccountId] = useLocalStorage(
    storageKeys.reportFilters.myDevicesAccount,
    null,
    AccountIdSchema,
  )

  function add(device: MyDevice) {
    setDevices((current) => [...current.filter(({ id }) => id !== device.id), device])
  }

  function remove(deviceIds: string[]) {
    setDevices((current) => {
      const next = current.filter(({ id }) => !deviceIds.includes(id))
      if (next.length === 0) setAccountId(null)
      return next
    })
  }

  /** From now on no other account gets these devices, even if adding them fails. */
  function reserveFor(userId: string) {
    try {
      setAccountId(userId, { notifyOnError: false })
      return true
    } catch {
      return false
    }
  }

  return {
    devices,
    isHydrated,
    add,
    remove,
    reserveFor,
    waitingFor: (userId: string | undefined) =>
      userId && (accountId === null || accountId === userId) ? devices : NO_DEVICES,
  }
}
