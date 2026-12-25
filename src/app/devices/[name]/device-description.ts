import { type DeviceRecord } from '@/server/db/seo-queries'

/** For search results and link previews. */
export function getDeviceDescription(device: Pick<DeviceRecord, 'name' | 'chip'>): string {
  const subject = device.chip ? `${device.name} with ${device.chip.name}` : device.name
  return `${subject}: how games run on it, with the best emulator for each system.`
}
