import { Puzzle } from 'lucide-react'
import { ImageRenderer } from '@/components/ui'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import getImageUrl from '@/utils/getImageUrl'

interface Props {
  game: GameChoice
}

export function GameThumbnail(props: Props) {
  const imageUrl = props.game.boxartUrl ?? props.game.imageUrl

  if (!imageUrl) {
    return (
      <div className="w-12 h-16 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
        <Puzzle className="w-6 h-6 text-gray-400" />
      </div>
    )
  }
  return (
    <div className="relative w-12 h-16 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
      <ImageRenderer
        src={getImageUrl(imageUrl, props.game.title)}
        alt={props.game.title}
        fill
        className="object-cover"
        sizes="48px"
      />
    </div>
  )
}
