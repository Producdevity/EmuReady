import { Plus } from 'lucide-react'
import Link from 'next/link'
import { Button, Card, Verdict } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { formatCountLabel } from '@/utils/text'
import { addReportHref } from './add-report-href'
import { type GameReportType } from './useGameReportsState'

interface Props {
  gameId: string
  type: GameReportType
  facets: GameReportFacets
  onTypeChange: (type: GameReportType) => void
}

export function UntestedGame(props: Props) {
  const otherType = props.type === 'pc' ? 'handheld' : 'pc'
  const otherCount = props.facets[otherType].total
  const kind = otherCount > 0 ? REPORT_KINDS[props.type].label : 'Compatibility Report'

  return (
    <Card className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <Verdict label="Untested">{`No ${kind}s for this game.`}</Verdict>
      <div className="flex flex-wrap gap-3">
        <Button asChild icon={Plus}>
          <Link href={addReportHref(props.type, props.gameId)}>Add report</Link>
        </Button>
        {otherCount > 0 && (
          <Button variant="secondary" onClick={() => props.onTypeChange(otherType)}>
            {`View ${formatCountLabel(REPORT_KINDS[otherType].label, otherCount)}`}
          </Button>
        )}
      </div>
    </Card>
  )
}
