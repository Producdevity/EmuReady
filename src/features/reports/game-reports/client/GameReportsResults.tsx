'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useEffect, useEffectEvent } from 'react'
import { Button, EmptyState, ListSkeleton, Pagination, Select } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import { addReportHref } from './add-report-href'
import { type GameReportsState, type GameReportType } from './useGameReportsState'
import type { GameReportSort } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import type { PaginationResult } from '@/schemas/pagination'

const SORT_CHOICES: { value: GameReportSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'successRate', label: 'Most helpful' },
  { value: 'performance', label: 'Best rating' },
]

interface PageQuery {
  data: { pagination: PaginationResult } | undefined
  isPending: boolean
  isPlaceholderData: boolean
  isError: boolean
  refetch: () => unknown
}

interface Props {
  gameId: string
  type: GameReportType
  /** Reports of this type for the game before filters. */
  total: number
  state: GameReportsState
  query: PageQuery
  hasActiveFilters: boolean
  onClearFilters: () => void
  onPageChange: (page: number) => void
  notice?: ReactNode
  children: ReactNode
}

export function GameReportsResults(props: Props) {
  const { state, query } = props
  const pagination = query.data?.pagination
  const lastPage = pagination?.pages ?? 0
  const page = state.page
  const showLastPage = useEffectEvent(() => state.showLastPage(lastPage))
  useEffect(() => {
    if (lastPage > 0 && page > lastPage) showLastPage()
  }, [lastPage, page])

  const noun = REPORT_KINDS[props.type].label
  const addButton = (
    <Button asChild icon={Plus}>
      <Link href={addReportHref(props.type, props.gameId)}>Add report</Link>
    </Button>
  )

  if (props.total === 0) {
    return (
      <EmptyState
        title={`No ${noun}s`}
        detail={`Add the first ${noun} for this game.`}
        className="py-16"
      >
        {addButton}
      </EmptyState>
    )
  }

  const matching = props.hasActiveFilters && !query.isError ? pagination?.total : props.total

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 aria-live="polite" className="text-section tabular-nums">
          {matching === undefined ? `${noun}s` : formatCountLabel(noun, matching)}
        </h2>
        <Select
          label="Sort by"
          hideLabel
          size="sm"
          options={SORT_CHOICES}
          value={state.sort}
          onChange={state.setSort}
          className="w-38 desk:w-44"
        />
      </div>

      {props.notice}

      {query.isPending ? (
        <ListSkeleton rows={6} />
      ) : query.isError ? (
        <EmptyState title="Reports could not be loaded">
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </EmptyState>
      ) : pagination?.total === 0 ? (
        <EmptyState title="No reports match these filters">
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="secondary" onClick={props.onClearFilters}>
              Clear filters
            </Button>
            {addButton}
          </div>
        </EmptyState>
      ) : (
        <div className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}>
          {props.children}
        </div>
      )}

      {pagination && pagination.pages > 1 && (
        <Pagination
          page={page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          itemsPerPage={pagination.limit}
          onPageChange={props.onPageChange}
        />
      )}
    </div>
  )
}
