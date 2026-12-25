import { RowTooltip } from '@/components/listings/RowTooltip'
import { type ReportRow } from './report-row'

interface Props {
  report: ReportRow
  href: string
}

export function RatingName(props: Props) {
  const { label, description } = props.report.performance
  if (!description) return label
  return (
    <RowTooltip href={props.href} text={description}>
      {label}
    </RowTooltip>
  )
}
