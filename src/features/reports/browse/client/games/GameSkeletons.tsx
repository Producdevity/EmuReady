import { GameTileSkeleton } from '@/components/games/GameTileSkeleton'
import { gameGridClassName } from './game-grid'

const COVERS = 12

export function GameSkeletons() {
  return (
    <ul className={gameGridClassName}>
      {Array.from({ length: COVERS }, (_, index) => (
        <li key={index}>
          <GameTileSkeleton />
        </li>
      ))}
    </ul>
  )
}
