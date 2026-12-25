import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { hasEnoughReportsToRank } from '@/features/reports/hardware-results/shared/rank-results'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { type RouterOutput } from '@/types/trpc'
import { SystemShare } from './SystemShare'

interface Props {
  system: RouterOutput['hardwareResults']['device']['own']['systems'][number]
  /** Names the results of the page next to those of the other device. */
  name: string
  comparedWith?: { name: string; ratings: RatingCounts | null }
  reportsHref: string
}

/** How games of a system run on a device, and the emulator with the best results. */
export function DeviceSystemCard(props: Props) {
  const { system, comparedWith } = props
  const { emulator } = system.best

  return (
    <div className="flex h-full flex-col gap-3 rounded-list bg-card-face px-4.5 pt-2 pb-2.5 shadow-raised">
      <Link
        href={props.reportsHref}
        aria-label={`Reports for ${system.name}`}
        className="flex min-h-11 items-center justify-between gap-2.5 font-semibold hover:text-accent"
      >
        {system.name}
        <ChevronRight aria-hidden className="size-4.5 shrink-0 text-soft" />
      </Link>
      <SystemShare name={comparedWith && props.name} ratings={system.ratings} />
      {comparedWith && <SystemShare name={comparedWith.name} ratings={comparedWith.ratings} />}
      <Link
        href={`/emulators/${emulator.address}`}
        className="mt-auto flex min-h-14 items-center gap-2.5 border-t pt-2.5 hover:text-accent"
      >
        <EmulatorLogo name={emulator.name} logo={emulator.logo} size="sm" />
        <span className="min-w-0 leading-5">
          <span className="block text-sm text-soft">
            {hasEnoughReportsToRank(system.best) ? 'Best results with' : 'Reported with'}
          </span>
          <span className="block font-semibold wrap-anywhere">{emulator.name}</span>
        </span>
      </Link>
    </div>
  )
}
