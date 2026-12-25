import Link from 'next/link'
import { reportHref } from '@/data/report-kinds'
import { type GameAnswer } from '@/features/reports/game-reports/shared/game-answer.schemas'
import { type GameReportType } from './useGameReportsState'

interface Props {
  report: NonNullable<GameAnswer['report']>
  type: GameReportType
  /** Names the hardware when the report is not from the device in question. */
  hasHardware: boolean
}

export function BestReport(props: Props) {
  const { report } = props
  const rows = [
    ...(props.hasHardware || report.settings.length === 0
      ? [{ label: props.type === 'pc' ? 'Hardware' : 'Device', value: report.hardware }]
      : []),
    ...report.settings,
  ]

  return (
    <section className="flex min-w-0 flex-col items-start">
      <h2 className="text-sm text-soft">{`Best report: ${report.rating.label}`}</h2>
      <dl className="mt-1.5 w-full space-y-1">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4 leading-5.5">
            <dt className="text-soft">{row.label}</dt>
            <dd className="min-w-0 text-right font-semibold wrap-anywhere">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-auto pt-3">
        <Link
          href={reportHref(props.type, report.id)}
          className="relative touch-area font-semibold text-accent hover:underline"
        >
          {report.authorName ? `View report by ${report.authorName}` : 'View report'}
        </Link>
      </p>
    </section>
  )
}
