import { BadgeCheck } from 'lucide-react'
import { RowTooltip } from '@/components/listings/RowTooltip'
import { type ReportRow } from './report-row'

interface Props {
  report: ReportRow
  href: string
}

export function VerifiedMark(props: Props) {
  const { developerVerifications: verifications, emulator } = props.report
  if (verifications.length === 0) return null

  const names = verifications.map(({ developer }) => developer.name ?? 'Anonymous').join(', ')
  const label =
    verifications.length === 1
      ? `Verified by a developer of ${emulator.name}`
      : `Verified by ${verifications.length} developers of ${emulator.name}`

  return (
    <RowTooltip href={props.href} text={`${label}: ${names}`}>
      <BadgeCheck aria-hidden className="size-4 shrink-0 text-success" />
      <span className="sr-only">{label}</span>
    </RowTooltip>
  )
}
