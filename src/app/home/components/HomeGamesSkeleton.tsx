import { GameTileSkeleton } from '@/components/games/GameTileSkeleton'
import { Section } from '@/components/ui/Section'
import { wellRatedTitle } from '@/features/reports/ratings/client/well-rated-title'

export function HomeGamesSkeleton() {
  return (
    <div aria-hidden>
      <Section
        title={
          <span className="animate-pulse rounded-sm bg-skeleton box-decoration-clone text-transparent">
            {wellRatedTitle(undefined)}
          </span>
        }
        actions={<span className="invisible font-semibold">View all games</span>}
      >
        <div className="grid grid-cols-3 large-text:grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-6 desk:grid-cols-7 desk:gap-x-5.5">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="max-desk:nth-7:hidden">
              <GameTileSkeleton hasSystem />
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
