import {
  type DeviceGroups,
  type DeviceList,
} from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import { type CatalogDevice, type CatalogGroup } from './device-catalog.types'

export function toDeviceGroup(group: CatalogGroup): DeviceGroups['groups'][number] {
  const { id, name, address, deviceCount, reportCount } = group
  return { id, name, address, deviceCount, reportCount }
}

export function toDeviceCard(device: CatalogDevice): DeviceList['devices'][number] {
  const { id, name, address, chip, ratings } = device
  return {
    id,
    name,
    address,
    chip: chip && {
      id: chip.id,
      name: chip.name,
      address: chip.address,
      reportCount: chip.reportCount,
    },
    ratings,
  }
}
