import Link from 'next/link'
import { type RankedEmulator, type SystemRanking } from '@/app/emulators/emulator-ranking'
import { goodPercentage, reportCountOf } from '@/components/catalog/good-share'
import { toMatrixRatings } from '@/components/catalog/matrix-ratings'
import { EmulatorLogo } from '@/components/icons'
import { Cover, RatingMatrix } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { hasEnoughReportsToRank } from '@/features/reports/hardware-results/shared/rank-results'
import { cn } from '@/lib/utils'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'

interface Props {
  entry: RankedEmulator
  games?: SystemRanking['bestGames']
  /** Names the system, where the section around it does not. */
  systemName?: string
  note?: string
}

/** The emulator with the best results of a system. */
export function LeadEmulator(props: Props) {
  const { emulator, ratings } = props.entry
  const games = props.games ?? []
  const subtitle = props.systemName ?? (hasEnoughReportsToRank(props.entry) ? 'Best results' : null)

  return (
    <Link
      href={`/emulators/${emulator.address}`}
      className={cn(
        keySurfaceClassName,
        pressMotionClassName,
        'grid grid-cols-1 gap-4 rounded-card px-5 py-5 desk:px-6',
        !props.systemName &&
          'sm:max-xl:grid-cols-[minmax(12rem,1fr)_minmax(0,35rem)] sm:max-xl:gap-x-8 xl:h-full xl:max-h-104 xl:grid-rows-[auto_1fr_auto]',
      )}
    >
      <span className="grid grid-cols-1 gap-4">
        <span className="flex items-center gap-3.5 large-text:flex-col large-text:items-start">
          <EmulatorLogo name={emulator.name} logo={emulator.logo} size="lg" className="size-15" />
          <span className="min-w-0">
            <span className="block text-[1.375rem] leading-7 font-semibold wrap-anywhere">
              {emulator.name}
            </span>
            {subtitle && <span className="block text-soft">{subtitle}</span>}
          </span>
        </span>
        {games.length > 0 && (
          <span aria-hidden className="grid grid-cols-3 gap-2.5 sm:max-xl:hidden">
            {games.map((game) => (
              <Cover key={game.id} title={game.title} src={getGameImageUrl(game)} />
            ))}
          </span>
        )}
        {props.note && <span className="text-sm text-soft">{props.note}</span>}
      </span>
      <span
        aria-hidden
        className={cn('block self-end', !props.systemName && 'sm:max-xl:row-span-2')}
      >
        <RatingMatrix ratings={toMatrixRatings(ratings)} rows={6} dotsPerRow={3} isBare />
      </span>
      <span
        className={cn(
          'flex items-end justify-between gap-3 leading-5 text-soft tabular-nums',
          !props.systemName && 'sm:max-xl:flex-col sm:max-xl:items-start sm:max-xl:self-end',
        )}
      >
        <span>
          <span className="block text-3xl leading-8.5 font-bold tracking-tight text-ink">
            {goodPercentage(ratings)}
          </span>
          {' Great or better'}
        </span>
        <span>
          <span className="sr-only">, </span>
          {formatCountLabel('report', reportCountOf(ratings))}
        </span>
      </span>
    </Link>
  )
}
