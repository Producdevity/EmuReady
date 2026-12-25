import { GameTileSkeleton } from '@/components/games/GameTileSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'

export function HomeGamesSkeleton() {
  return (
    <div>
      <Skeleton className="mb-4 h-7 w-64" />
      <div className="grid grid-cols-3 gap-x-3.5 gap-y-6 sm:grid-cols-6 desk:grid-cols-7 desk:gap-x-5.5">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="max-desk:nth-7:hidden">
            <GameTileSkeleton hasSystem />
          </div>
        ))}
      </div>
    </div>
  )
}
