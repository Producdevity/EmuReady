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

  function save(next: MyDevice[]) {
    setDevices(next)
    if (next.length === 0) setAccountId(null)
  }

  function remove(deviceId: string) {
    setDevices((current) => current.filter(({ id }) => id !== deviceId))
    if (devices.every(({ id }) => id === deviceId)) setAccountId(null)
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
    save,
    remove,
    reserveFor,
    waitingFor: (userId: string | undefined) =>
      userId && (accountId === null || accountId === userId) ? devices : NO_DEVICES,
  }
}
