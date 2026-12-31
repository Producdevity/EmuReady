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

  function change(edit: (devices: MyDevice[]) => MyDevice[]) {
    let isEmpty = false
    setDevices((current) => {
      const next = edit(current)
      isEmpty = next.length === 0
      return next
    })
    if (isEmpty) setAccountId(null)
  }

  function clear() {
    setDevices([])
    setAccountId(null)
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
    change,
    clear,
    reserveFor,
    waitingFor: (userId: string | undefined) =>
      userId && (accountId === null || accountId === userId) ? devices : NO_DEVICES,
  }
}
