import { getPageParam } from '@/utils/url-params'
import { type DeviceGrouping } from './hardware-results.schemas'

export const BY_NAME_VIEW = 'az'

export interface DeviceListAddress {
  search: string
  brand: string | null
  chip: string | null
  isByName: boolean
  page: number
  /** What the list beside the devices shows. */
  grouping: DeviceGrouping
}

export function readDeviceList(params: URLSearchParams): DeviceListAddress {
  const chip = params.get('chip') || null
  return {
    search: params.get('search')?.trim() ?? '',
    brand: chip ? null : params.get('brand') || null,
    chip,
    isByName: params.get('view') === BY_NAME_VIEW,
    page: getPageParam(params),
    grouping: chip || params.get('by') === 'chip' ? 'chip' : 'brand',
  }
}

/** What the list of devices asks for. The server asks the same for the page it sends. */
export function getDeviceListInput(address: DeviceListAddress) {
  return {
    search: address.search || undefined,
    brand: address.brand ?? undefined,
    chip: address.chip ?? undefined,
    order: address.isByName ? ('name' as const) : ('reports' as const),
    page: address.page,
  }
}
