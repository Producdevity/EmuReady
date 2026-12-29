import Link from 'next/link'
import { REPORT_KINDS } from '@/data/report-kinds'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { ListingType } from '@/schemas/common'
import { formatCountLabel } from '@/utils/text'

interface Props {
  emulator: { id: string; _count: { listings: number; pcListings: number } }
}

function EmulatorReportLinks(props: Props) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 px-1 text-sm font-semibold text-accent">
      {ListingType.options.map((kind) => {
        const { listings, pcListings } = props.emulator._count
        const count = kind === 'pc' ? pcListings : listings
        if (!count) return null
        return (
          <Link
            key={kind}
            href={filteredReportsHref(kind, 'emulator', props.emulator.id)}
            className="hover:underline"
          >
            {formatCountLabel(REPORT_KINDS[kind].label, count)}
          </Link>
        )
      })}
    </div>
  )
}

export default EmulatorReportLinks
