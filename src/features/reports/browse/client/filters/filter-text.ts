import { type PcFilters } from '@/features/reports/browse/shared/report-filters.schemas'

const NAMES_SHOWN = 2

/** "A", "A or B", "A, B or 2 more". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= NAMES_SHOWN) return names.join(' or ')
  const shown = names.slice(0, NAMES_SHOWN).join(', ')
  return `${shown} or ${names.length - NAMES_SHOWN} more`
}

export function memoryText(filters: Pick<PcFilters, 'minMemory' | 'maxMemory'>): string | null {
  const { minMemory, maxMemory } = filters
  if (minMemory === null && maxMemory === null) return null
  if (minMemory === maxMemory) return `${minMemory} GB`
  if (maxMemory === null) return `${minMemory} GB or more`
  if (minMemory === null) return `up to ${maxMemory} GB`
  return `${minMemory} to ${maxMemory} GB`
}

export function countText(noun: string, count: number): string {
  return `${count.toLocaleString('en')} ${noun}${count === 1 ? '' : 's'}`
}
