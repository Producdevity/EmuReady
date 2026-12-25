import { type DeviceSortField } from '@/schemas/device'
import { type SortDirection } from '@/types/api'

export const DEVICE_ORDERS = [
  { value: 'name', label: 'Brand, A to Z' },
  { value: 'brand-desc', label: 'Brand, Z to A' },
  { value: 'model', label: 'Model, A to Z' },
  { value: 'model-desc', label: 'Model, Z to A' },
  { value: 'chip', label: 'Chip, A to Z' },
  { value: 'chip-desc', label: 'Chip, Z to A' },
  { value: 'reports', label: 'Most reports' },
  { value: 'reports-asc', label: 'Fewest reports' },
] as const

type DeviceOrder = (typeof DEVICE_ORDERS)[number]['value']

interface DeviceSort {
  sortField: DeviceSortField
  sortDirection: SortDirection
}

export const DEVICE_SORTS: Record<DeviceOrder, DeviceSort> = {
  name: { sortField: 'brand', sortDirection: 'asc' },
  'brand-desc': { sortField: 'brand', sortDirection: 'desc' },
  model: { sortField: 'modelName', sortDirection: 'asc' },
  'model-desc': { sortField: 'modelName', sortDirection: 'desc' },
  chip: { sortField: 'soc', sortDirection: 'asc' },
  'chip-desc': { sortField: 'soc', sortDirection: 'desc' },
  reports: { sortField: 'listings', sortDirection: 'desc' },
  'reports-asc': { sortField: 'listings', sortDirection: 'asc' },
}
