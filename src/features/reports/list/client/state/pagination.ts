import { isIncludedIn } from 'remeda'
import { PAGE_SIZE_OPTIONS, type PageSizeOption, PAGINATION } from '@/data/constants'

export function parseLimit(value: string | null, maxLimit: number): PageSizeOption {
  if (!value) return PAGINATION.PUBLIC_DEFAULT_LIMIT
  const parsed = parseInt(value, 10)
  if (isNaN(parsed) || parsed < 1) return PAGINATION.PUBLIC_DEFAULT_LIMIT

  const validOptions = PAGE_SIZE_OPTIONS.filter((opt) => opt <= maxLimit)
  if (isIncludedIn(parsed, validOptions)) return parsed

  return validOptions.reduce((prev, curr) =>
    Math.abs(curr - parsed) < Math.abs(prev - parsed) ? curr : prev,
  )
}
