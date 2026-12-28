'use client'

import { useEffect, useEffectEvent, useRef } from 'react'
import { Button, Card } from '@/components/ui'
import { api } from '@/lib/api'
import { GameReportsTabs } from './GameReportsTabs'
import { handheldReportsInput, pcReportsInput, useGameReportsState } from './useGameReportsState'

interface Props {
  gameId: string
  canEdit: boolean
}

export function GameReports(props: Props) {
  const sectionRef = useRef<HTMLElement>(null)
  const state = useGameReportsState()
  const facetsQuery = api.gameReports.facets.useQuery({ gameId: props.gameId })
  const utils = api.useUtils()

  // Starts the first page together with the facets; the list reuses it by its query key.
  // Without a type in the address this guesses Handheld, which is wrong only for PC-only games.
  const prefetchFirstPage = useEffectEvent(() => {
    if (state.type === 'pc') void utils.gameReports.pc.prefetch(pcReportsInput(props.gameId, state))
    else void utils.gameReports.handheld.prefetch(handheldReportsInput(props.gameId, state))
  })
  useEffect(() => prefetchFirstPage(), [props.gameId])

  function handlePageChange(page: number) {
    state.setPage(page)
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section ref={sectionRef} aria-labelledby="game-reports-heading" className="scroll-mt-20">
      <Card className="p-6">
        <h2
          id="game-reports-heading"
          className="mb-4 text-2xl font-bold text-gray-900 dark:text-white"
        >
          Compatibility Reports
        </h2>

        {facetsQuery.isPending ? (
          <div className="space-y-4" aria-busy>
            <div className="h-11 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-900/60" />
            <div className="h-40 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-900/60" />
          </div>
        ) : facetsQuery.isError ? (
          <div className="py-8 text-center">
            <p className="text-gray-600 dark:text-gray-400">Couldn&apos;t load the reports.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => facetsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : (
          <GameReportsTabs
            gameId={props.gameId}
            canEdit={props.canEdit}
            facets={facetsQuery.data}
            state={state}
            onPageChange={handlePageChange}
          />
        )}
      </Card>
    </section>
  )
}
