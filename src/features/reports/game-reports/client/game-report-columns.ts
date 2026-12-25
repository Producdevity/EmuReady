import { cn } from '@/lib/utils'

/** The columns that the header and every row share. */
export function getReportRowClassName(canEdit: boolean) {
  return cn(
    'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-4 @min-[46rem]:px-5',
    canEdit
      ? '@min-[46rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_5.5rem_5rem_minmax(0,0.9fr)_6.5rem_2.5rem]'
      : '@min-[46rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_5.5rem_5rem_minmax(0,0.9fr)_6.5rem]',
  )
}
