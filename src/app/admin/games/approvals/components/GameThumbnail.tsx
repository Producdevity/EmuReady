'use client'

import ImageIndicators from '@/app/admin/components/ImageIndicators'
import { type Game } from '@/app/admin/games/approvals/GameApprovalsClientPage'
import { ImageRenderer } from '@/components/ui'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

interface Props {
  game: Game
  onClick: (game: Game) => void
}

export function GameThumbnail(props: Props) {
  return (
    <div className="flex-shrink-0 h-16 w-20 flex justify-center items-center relative">
      <button
        type="button"
        onClick={() => props.onClick(props.game)}
        className="group relative block"
      >
        <div className="h-16 w-20 rounded-md overflow-hidden relative">
          <ImageRenderer
            src={getGameImageUrl(props.game)}
            alt={props.game.title}
            fill
            className="object-cover cursor-pointer hover:opacity-80 transition-opacity"
            unoptimized
          />
        </div>
        <div className="absolute -bottom-1 -right-1">
          <ImageIndicators game={props.game} />
        </div>
      </button>
    </div>
  )
}
