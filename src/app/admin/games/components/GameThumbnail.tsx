'use client'

import ImageIndicators from '@/app/admin/components/ImageIndicators'
import { type Game } from '@/app/admin/games/AdminGamesClientPage'
import { ImageRenderer } from '@/components/ui'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

interface Props {
  game: Game
  onClick: (game: Game) => void
}

export function GameThumbnail(props: Props) {
  return (
    <div className="flex-shrink-0 h-16 w-16 flex justify-center items-center relative">
      <button
        type="button"
        onClick={() => props.onClick(props.game)}
        className="group relative block"
      >
        <ImageRenderer
          src={getGameImageUrl(props.game)}
          alt={props.game.title}
          width={64}
          height={64}
          className="rounded-md object-cover max-h-16 cursor-pointer hover:opacity-80 transition-opacity"
          style={{ width: 'auto', height: 'auto' }}
          unoptimized
        />
        <div className="absolute -bottom-1 -right-1">
          <ImageIndicators game={props.game} />
        </div>
      </button>
    </div>
  )
}
