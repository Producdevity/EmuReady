import { type ReportSort } from '@/features/reports/browse/shared/report-browse.schemas'
import { type SortDirection } from '@/types/api'
import { type ReportColumn } from './report-columns'

interface PhoneSort {
  value: `${ReportSort}:${SortDirection}`
  label: string
  sort: ReportSort
  sortDirection: SortDirection
}

const FIRST_SORTS: PhoneSort[] = [
  toSort('date', 'desc', 'Newest'),
  toSort('date', 'asc', 'Oldest'),
  toSort('rating', 'asc', 'Best rating'),
  toSort('rating', 'desc', 'Worst rating'),
  toSort('helpful', 'desc', 'Most helpful votes'),
  toSort('helpful', 'asc', 'Fewest helpful votes'),
]

/** Every order that the columns of a wide screen offer. */
export function getPhoneSorts(columns: ReportColumn[]): PhoneSort[] {
  const others = columns.flatMap(({ sort, label }) => {
    if (!sort || FIRST_SORTS.some((first) => first.sort === sort)) return []
    const [up, down] = sort === 'memory' ? ['least first', 'most first'] : ['A to Z', 'Z to A']
    return [toSort(sort, 'asc', `${label}, ${up}`), toSort(sort, 'desc', `${label}, ${down}`)]
  })
  return [...FIRST_SORTS, ...others]
}

function toSort(sort: ReportSort, sortDirection: SortDirection, label: string): PhoneSort {
  return { value: `${sort}:${sortDirection}`, label, sort, sortDirection }
}
