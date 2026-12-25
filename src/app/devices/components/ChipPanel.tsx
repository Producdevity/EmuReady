import Link from 'next/link'
import { ChipFacts } from '@/components/catalog/ChipFacts'
import { toMatrixRatings } from '@/components/catalog/matrix-ratings'
import { RatingMatrix, Verdict } from '@/components/ui'
import { toRatingShare } from '@/features/reports/shared/good-ratings'
import { verdictRank } from '@/features/reports/shared/verdict-rank'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  chip: NonNullable<RouterOutput['hardwareResults']['devices']['chip']>
  labels: ReadonlyMap<number, string>
}

/** The results of all devices with a chip, above the list of them. */
export function ChipPanel(props: Props) {
  const { chip, labels } = props
  const { good, total } = toRatingShare(chip.ratings)
  const rank = verdictRank(new Map(chip.ratings.map((count, index) => [index + 1, count])))

  return (
    <section
      aria-label={`Results with ${chip.name}`}
      className="mb-6 grid items-center gap-x-9 gap-y-4 rounded-card bg-well px-4 py-4.5 shadow-sunken sm:px-7 sm:py-5.5 xl:grid-cols-[20rem_minmax(0,1fr)]"
    >
      {rank !== null && (
        <RatingMatrix ratings={toMatrixRatings(chip.ratings, labels)} rows={6} dotsPerRow={3} />
      )}
      <div>
        {rank === null ? (
          <p className="text-soft">{`No reports for devices with ${chip.name}`}</p>
        ) : (
          <>
            <p className="text-soft">Most common rating</p>
            <Verdict rank={rank} label={labels.get(rank) ?? '\u00a0'} />
            <p className="text-pretty tabular-nums">
              <strong className="font-bold">{good.toLocaleString('en')}</strong>
              {` of ${total.toLocaleString('en')} ${total === 1 ? 'report is' : 'reports are'} Great or better`}
            </p>
            <Link
              href={`/listings?socIds=${chip.id}`}
              className="relative mt-1 inline-block touch-area font-semibold text-accent hover:underline"
            >
              View reports
            </Link>
          </>
        )}
        <ChipFacts chip={chip} className="mt-3.5 flex flex-wrap gap-x-7 gap-y-2" />
      </div>
    </section>
  )
}
