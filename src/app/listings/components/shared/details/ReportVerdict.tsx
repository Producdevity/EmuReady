import { type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { RatingRail } from '@/components/ui/RatingRail'
import { Verdict } from '@/components/ui/Verdict'
import { type DetailedReport } from './report'

interface Props {
  performance: Pick<DetailedReport['performance'], 'label' | 'rank' | 'description'>
  hardwareName: ReactNode
  hardwareDetail: ReactNode
  /** How the hardware relates to the viewer's own. */
  ownHardwareText: string | null
}

export function ReportVerdict(props: Props) {
  const { performance } = props

  return (
    <div className="rounded-card bg-well p-4.5 shadow-sunken">
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="text-[1.0625rem] font-semibold wrap-anywhere">{props.hardwareName}</span>
        {props.ownHardwareText && (
          <Badge variant="primary" className="bg-card-face shadow-raised">
            {props.ownHardwareText}
          </Badge>
        )}
      </p>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-soft">
        {props.hardwareDetail}
      </div>
      <Verdict label={performance.label} rank={performance.rank} className="mt-2" />
      <RatingRail rank={performance.rank} size="lg" className="mt-2.5 w-full max-w-80" />
      {performance.description && <p className="mt-3">{performance.description}</p>}
    </div>
  )
}
