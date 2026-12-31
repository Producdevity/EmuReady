import { type ListingType } from '@/schemas/common'
import { LINK_IDS_BY_KIND } from './report-link'
import { type LinkPart, type ReportLink } from './useReportLink'

const PART_LABELS: Record<LinkPart, string> = {
  gameId: 'game',
  deviceId: 'device',
  cpuId: 'processor',
  gpuId: 'graphics card',
  emulatorId: 'emulator',
  config: 'settings',
}

interface Props {
  link: ReportLink
  reportType: ListingType
}

export function ReportLinkNotice(props: Props) {
  const shown: readonly LinkPart[] = [...LINK_IDS_BY_KIND[props.reportType], 'config']
  const labels = props.link.failed
    .filter((part) => shown.includes(part))
    .map((part) => PART_LABELS[part])
  if (labels.length === 0) return null

  const text = `Not filled in from the link: ${labels.join(', ')}.`
  return (
    <p className="page-width pt-5">{props.link.reason ? `${text} ${props.link.reason}` : text}</p>
  )
}
