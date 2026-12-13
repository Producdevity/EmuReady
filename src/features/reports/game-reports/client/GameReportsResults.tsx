'use client'

import { ArrowUpDown, CircleX, Plus, SearchX } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useEffect, useEffectEvent } from 'react'
import { Button, LoadingSpinner, Pagination, Select } from '@/components/ui'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import type { GameReportSort } from '../shared/game-report-list.schemas'
import type { PaginationResult } from '@/schemas/pagination'

const SORT_CHOICES: { value: GameReportSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'successRate', label: 'Most verified' },
  { value: 'performance', label: 'Best performance' },
]

interface PageQuery {
  data: { pagination: PaginationResult } | undefined
  isPending: boolean
  isFetching: boolean
  isError: boolean
  refetch: () => unknown
}

interface Props {
  /** What one report is called, for example "Handheld Report". */
  noun: string
  addHref: string
  /** Reports of this type for the game before filters. */
  total: number
  /** Columns of the filter grid on wide screens, sort included. */
  filterColumns?: 3 | 4
  filters: ReactNode
  quickFilters?: ReactNode
  notice?: ReactNode
  hasActiveFilters: boolean
  onClearFilters: () => void
  sort: GameReportSort
  onSortChange: (sort: GameReportSort) => void
  query: PageQuery
  page: number
  onPageChange: (page: number) => void
  /** Called when the address asks for a page past the last one, such as an old shared link. */
  onPageOutOfRange: (lastPage: number) => void
  children: ReactNode
}

/** Filters, sort, result count, states and pagination around one type's report table. */
export function GameReportsResults(props: Props) {
  const lastPage = props.query.data?.pagination.pages ?? 0
  const page = props.page
  const showLastPage = useEffectEvent(() => props.onPageOutOfRange(lastPage))
  useEffect(() => {
    if (lastPage > 0 && page > lastPage) showLastPage()
  }, [lastPage, page])

  if (props.total === 0) {
    return (
      <div className="py-10 text-center">
        <p className="text-gray-600 dark:text-gray-400">
          No {props.noun}s for this game yet. Yours would be the first.
        </p>
        <Button asChild variant="primary" size="sm" className="mt-4">
          <Link href={props.addHref}>
            <Plus className="h-4 w-4" />
            Add a {props.noun}
          </Link>
        </Button>
      </div>
    )
  }

  const pagination = props.query.data?.pagination
  const matching = pagination?.total

  return (
    <div className="space-y-4">
      <div
        className={cn(
          'grid gap-4 sm:grid-cols-2',
          props.filterColumns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4',
        )}
      >
        {props.filters}
        <Select
          label="Sort by"
          leftIcon={<ArrowUpDown className="h-4 w-4" />}
          options={SORT_CHOICES}
          value={props.sort}
          onChange={props.onSortChange}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        {props.quickFilters}
        <span className="text-gray-600 dark:text-gray-400" aria-live="polite">
          {matching === undefined
            ? ' '
            : props.hasActiveFilters
              ? `${matching} of ${formatCountLabel(props.noun, props.total)}`
              : formatCountLabel(props.noun, props.total)}
        </span>
        {props.hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={props.onClearFilters}>
            <CircleX className="h-4 w-4" />
            Clear filters
          </Button>
        )}
      </div>

      {props.notice}

      {props.query.isPending ? (
        <LoadingSpinner text="Loading reports..." />
      ) : props.query.isError ? (
        <div className="py-8 text-center">
          <p className="text-gray-600 dark:text-gray-400">The reports could not be loaded.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => props.query.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : matching === 0 ? (
        <div className="py-8 text-center">
          <SearchX className="mx-auto h-8 w-8 text-gray-400" aria-hidden />
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            No {props.noun}s match these filters.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button variant="outline" size="sm" onClick={props.onClearFilters}>
              Clear filters
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href={props.addHref}>
                <Plus className="h-4 w-4" />
                Add a {props.noun}
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className={cn('transition-opacity', props.query.isFetching && 'opacity-60')}>
          {props.children}
        </div>
      )}

      {pagination && pagination.pages > 1 && (
        <Pagination
          page={props.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          itemsPerPage={pagination.limit}
          onPageChange={props.onPageChange}
        />
      )}
    </div>
  )
}
