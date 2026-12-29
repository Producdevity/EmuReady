'use client'

import { Circle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CatalogPage } from '@/app/admin/components/catalog'
import { getRatingColors } from '@/data/ratings'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import { PerformanceScaleSortField } from '@/schemas/performanceScale'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { formatCountLabel, pluralize } from '@/utils/text'
import { DeleteRatingDialog } from './components/DeleteRatingDialog'
import { RatingDetails } from './components/RatingDetails'
import { RatingForm } from './components/RatingForm'
import { countReports, type RatingEntry, toRatingEntry } from './performance-scale'

const SORTS = [
  { value: 'rank:asc', label: 'Best first' },
  { value: 'rank:desc', label: 'Worst first' },
  { value: 'label:asc', label: 'Name' },
]

export default function AdminPerformanceClientPage() {
  const table = useAdminTable({
    sortFields: PerformanceScaleSortField.options,
    defaultSortField: 'rank',
    defaultSortDirection: 'asc',
  })
  const utils = api.useUtils()
  const viewer = api.users.me.useQuery().data
  const canChange = hasPermission(viewer?.permissions, PERMISSIONS.MANAGE_SYSTEMS)
  const query = api.performanceScales.getWithCounts.useQuery(
    {
      search: table.debouncedSearch || undefined,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
    },
    { placeholderData: (previous) => previous },
  )
  const entries = useMemo(() => query.data?.map(toRatingEntry), [query.data])
  const canViewStatistics = hasPermission(viewer?.permissions, PERMISSIONS.VIEW_STATISTICS)
  const stats = api.performanceScales.stats.useQuery(undefined, { enabled: canViewStatistics })
  const deleteRating = api.performanceScales.delete.useMutation()
  const [replacing, setReplacing] = useState<RatingEntry | null>(null)

  return (
    <CatalogPage
      title="Ratings"
      noun="rating"
      facts={
        (viewer && !canViewStatistics) || stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('rating', stats.data?.total) },
              { value: stats.data?.withListings, label: 'with reports' },
              { value: stats.data?.withoutListings, label: 'without reports' },
            ]
      }
      entries={entries}
      query={query}
      table={table}
      sortFields={PerformanceScaleSortField.options}
      sorts={SORTS}
      searchLabel="Search ratings"
      renderRow={(rating) => ({
        title: rating.label,
        detail: rating.description,
        leading: (
          <Circle
            aria-hidden
            className={cn('size-3.5 shrink-0 fill-current', getRatingColors(rating.rank).fill)}
          />
        ),
        count: formatCountLabel('report', countReports(rating)),
      })}
      canChange={canChange}
      isInUse={() => false}
      shouldConfirmDelete={(rating) => {
        if (countReports(rating) === 0) return true
        setReplacing(rating)
        return false
      }}
      remove={(rating) => deleteRating.mutateAsync({ id: rating.scaleId })}
      refresh={() => utils.performanceScales.invalidate()}
      renderForm={(control) =>
        canChange ? (
          <RatingForm key={control.entry?.id ?? 'new'} control={control} />
        ) : (
          viewer && control.entry && <RatingDetails rating={control.entry} />
        )
      }
    >
      {replacing && (
        <DeleteRatingDialog
          rating={replacing}
          onClose={() => setReplacing(null)}
          onDeleted={() => {
            setReplacing(null)
            toast.success(`${replacing.label} deleted`)
            void utils.performanceScales.invalidate()
          }}
        />
      )}
    </CatalogPage>
  )
}
