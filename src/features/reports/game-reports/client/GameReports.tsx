'use client'

import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react'
import { ListSkeleton, LoadError, Skeleton } from '@/components/ui'
import { api } from '@/lib/api'
import { scrollToElement } from '@/utils/scroll-to-element'
import { GameReportTypeTabs } from './GameReportTypeTabs'
import { HandheldGameReports } from './HandheldGameReports'
import { PcGameReports } from './PcGameReports'
import { useGameFacets } from './useGameFacets'
import { handheldReportsInput, pcReportsInput } from './useGameReportsState'

interface Props {
  gameId: string
  canEdit: boolean
  /** Stands in for a game without reports. */
  empty?: ReactNode
}

export function GameReports(props: Props) {
  const topRef = useRef<HTMLDivElement>(null)
  const { state, query: facetsQuery, facets, type } = useGameFacets(props.gameId)
  const utils = api.useUtils()

  // Starts the first page together with the facets; the list reuses it by its query key.
  // Without a type in the address this guesses Handheld, which is wrong only for PC-only games.
  const prefetchFirstPage = useEffectEvent(() => {
    if (state.type === 'pc') void utils.gameReports.pc.prefetch(pcReportsInput(props.gameId, state))
    else void utils.gameReports.handheld.prefetch(handheldReportsInput(props.gameId, state))
  })
  useEffect(() => prefetchFirstPage(), [props.gameId])

  if (facetsQuery.isPending) {
    return (
      <div aria-busy className="@container">
        <output className="sr-only">Loading reports</output>
        <div className="grid gap-x-9 gap-y-6 @min-[56rem]:grid-cols-[20.75rem_minmax(0,1fr)]">
          <div className="space-y-4">
            <Skeleton className="h-11.5 rounded-track" />
            <Skeleton className="h-72 rounded-card" />
          </div>
          <div className="space-y-5">
            <Skeleton className="h-9 w-64" />
            <ListSkeleton rows={6} />
          </div>
        </div>
      </div>
    )
  }

  if (facetsQuery.isError) {
    return (
      <LoadError
        title="The reports could not be loaded"
        error={facetsQuery.error}
        onRetry={() => facetsQuery.refetch()}
      />
    )
  }

  if (!facets || facets.handheld.total + facets.pc.total === 0) return props.empty

  const tabs = <GameReportTypeTabs type={type} facets={facets} onTypeChange={state.setType} />
  if (facets[type].total === 0) return <div className="max-w-83">{tabs}</div>

  const Reports = type === 'pc' ? PcGameReports : HandheldGameReports

  function handlePageChange(page: number) {
    state.setPage(page)
    scrollToElement(topRef.current, 'start')
  }

  return (
    <div ref={topRef} className="@container scroll-mt-(--header-height)">
      <Reports
        gameId={props.gameId}
        canEdit={props.canEdit}
        facets={facets}
        state={state}
        onPageChange={handlePageChange}
        tabs={tabs}
      />
    </div>
  )
}
