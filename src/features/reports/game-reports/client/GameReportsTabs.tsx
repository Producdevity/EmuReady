'use client'

import { Smartphone, Monitor } from 'lucide-react'
import { SegmentedTabs } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { HandheldGameReports } from './HandheldGameReports'
import { PcGameReports } from './PcGameReports'
import { type useGameReportsState, type GameReportType } from './useGameReportsState'

interface Props {
  gameId: string
  canEdit: boolean
  facets: GameReportFacets
  state: ReturnType<typeof useGameReportsState>
  onPageChange: (page: number) => void
}

export function GameReportsTabs(props: Props) {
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
