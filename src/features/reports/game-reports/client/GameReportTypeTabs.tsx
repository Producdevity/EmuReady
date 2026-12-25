import { SegmentedTabs } from '@/components/ui'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { type GameReportType } from './useGameReportsState'

interface Props {
  type: GameReportType
  facets: GameReportFacets
  onTypeChange: (type: GameReportType) => void
}

export function GameReportTypeTabs(props: Props) {
  return (
    <SegmentedTabs
      activeTab={props.type}
      onTabChange={props.onTypeChange}
      tabs={[
        { id: 'handheld', label: 'Handheld', count: props.facets.handheld.total },
        { id: 'pc', label: 'PC', count: props.facets.pc.total },
      ]}
      className="grid w-full"
    />
  )
}
