'use client'

import { Monitor, Smartphone } from 'lucide-react'
import { useEffect, useEffectEvent, useRef } from 'react'
import { Button, Card, SegmentedTabs } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { HandheldGameReports } from './HandheldGameReports'
import { PcGameReports } from './PcGameReports'
import {
  handheldReportsInput,
  pcReportsInput,
  useGameReportsState,
  type GameReportType,
} from './useGameReportsState'
import type { GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'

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

interface TabsProps {
  gameId: string
  canEdit: boolean
  facets: GameReportFacets
  state: ReturnType<typeof useGameReportsState>
  onPageChange: (page: number) => void
}

function GameReportsTabs(props: TabsProps) {
  const type = props.state.type ?? defaultType(props.facets)

  return (
    <div className="space-y-6">
      <SegmentedTabs
        layoutId="game-reports-type"
        activeTab={type}
        onTabChange={(id) => props.state.setType(id === 'pc' ? 'pc' : 'handheld')}
        tabs={[
          {
            id: 'handheld',
            label: `${REPORT_KINDS.handheld.label}s`,
            icon: <Smartphone className="h-4 w-4" />,
            count: props.facets.handheld.total,
          },
          {
            id: 'pc',
            label: `${REPORT_KINDS.pc.label}s`,
            icon: <Monitor className="h-4 w-4" />,
            count: props.facets.pc.total,
          },
        ]}
      />

      {type === 'handheld' ? (
        <HandheldGameReports
          gameId={props.gameId}
          canEdit={props.canEdit}
          facets={props.facets.handheld}
          state={props.state}
          onPageChange={props.onPageChange}
        />
      ) : (
        <PcGameReports
          gameId={props.gameId}
          canEdit={props.canEdit}
          facets={props.facets.pc}
          state={props.state}
          onPageChange={props.onPageChange}
        />
      )}
    </div>
  )
}

function defaultType(facets: GameReportFacets): GameReportType {
  return facets.handheld.total === 0 && facets.pc.total > 0 ? 'pc' : 'handheld'
}
