import storageKeys from '@/data/storageKeys'
import { hardwareQuery } from '@/features/reports/browse/shared/address/filter-address'
import { type ReportFilters } from '@/features/reports/browse/shared/report-filters.schemas'

function storageKey(type: ReportFilters['type']): string {
  return `${storageKeys.reportFilters.otherType}_${type}`
}

/** Keeps the hardware filters of one type for as long as the tab is open. */
export function rememberHardware(filters: ReportFilters) {
  try {
    window.sessionStorage.setItem(storageKey(filters.type), hardwareQuery(filters))
  } catch {
    // Storage can be full or blocked. The filters are then empty after a switch.
  }
}

export function recallHardware(type: ReportFilters['type']): string | null {
  try {
    return window.sessionStorage.getItem(storageKey(type))
  } catch {
    return null
  }
}
