import Link from 'next/link'
import { REPORT_KINDS } from '@/data/report-kinds'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { ListingType } from '@/schemas/common'
import { formatCountLabel, pluralize } from '@/utils/text'

interface Props {
  emulator: { id: string; _count: { listings: number; pcListings: number } }
}

function EmulatorReportLinks(props: Props) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm font-semibold sm:flex-col">
      {ListingType.options.map((kind) => {
        const { listings, pcListings } = props.emulator._count
        const count = kind === 'pc' ? pcListings : listings
        const { label } = REPORT_KINDS[kind]
        return (
          <li key={kind}>
            {count > 0 ? (
              <Link
                href={filteredReportsHref(kind, 'emulator', props.emulator.id)}
                className="relative touch-area text-accent hover:underline"
              >
                {formatCountLabel(label, count)}
              </Link>
            ) : (
              <span className="font-normal text-soft">{`No ${pluralize(label, 0)}`}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default EmulatorReportLinks
