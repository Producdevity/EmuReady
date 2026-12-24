import { Skeleton } from '@/components/ui'
import { GameGrid } from './GameGrid'

const COVERS = 12

interface Props {
  isNarrow: boolean
}

export function GameSkeletons(props: Props) {
  return (
    <GameGrid isNarrow={props.isNarrow}>
      {Array.from({ length: COVERS }, (_, index) => (
        <li key={index}>
          <Skeleton className="aspect-3/4 rounded-cover" />
          <Skeleton className="mt-9 h-4 w-4/5" />
          <Skeleton className="mt-2.5 h-3.5 w-3/5" />
        </li>
      ))}
    </GameGrid>
  )
}
