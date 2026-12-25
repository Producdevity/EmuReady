import { Skeleton } from '@/components/ui/Skeleton'
import { gameGridClassName } from './game-grid'

const COVERS = 12

export function GameSkeletons() {
  return (
    <ul className={gameGridClassName}>
      {Array.from({ length: COVERS }, (_, index) => (
        <li key={index}>
          <Skeleton className="aspect-3/4 rounded-cover" />
          <Skeleton className="mt-9 h-4 w-4/5" />
          <Skeleton className="mt-2.5 h-3.5 w-3/5" />
        </li>
      ))}
    </ul>
  )
}
