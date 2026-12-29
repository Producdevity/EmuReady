import Link from 'next/link'
import { REPORT_KINDS } from '@/data/report-kinds'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  emulator: Pick<RouterOutput['emulators']['get']['emulators'][number], 'id' | '_count'>
  className: string
  onSelect?: () => void
}

function EmulatorReportLinks(props: Props) {
  return ListingType.options.map((kind) => {
    const { listings, pcListings } = props.emulator._count
    const count = kind === 'pc' ? pcListings : listings
    if (!count) return null
    return (
      <Link
        key={kind}
        href={filteredReportsHref(kind, 'emulator', props.emulator.id)}
        className={props.className}
        onClick={(event) => {
          event.stopPropagation()
          props.onSelect?.()
        }}
      >
        {REPORT_KINDS[kind].label}s
      </Link>
    )
  })
}

export default EmulatorReportLinks
