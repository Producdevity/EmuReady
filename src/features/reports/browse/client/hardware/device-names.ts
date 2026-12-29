import { type MyDevice } from '@/hooks/useMyDevices'

export function getDeviceNames(devices: MyDevice[]): string | null {
  const [first, ...others] = devices
  if (!first) return null
  return others.length === 0 ? first.name : `${first.name} and ${others.length} more`
}
