import { type PcFilters } from '@/features/reports/browse/shared/report-filters.schemas'

export function memoryText(filters: Pick<PcFilters, 'minMemory' | 'maxMemory'>): string | null {
  const { minMemory, maxMemory } = filters
  if (minMemory === null && maxMemory === null) return null
  if (minMemory === maxMemory) return `${minMemory} GB`
  if (maxMemory === null) return `${minMemory} GB or more`
  if (minMemory === null) return `up to ${maxMemory} GB`
  return `${minMemory} to ${maxMemory} GB`
}
