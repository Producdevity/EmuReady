import { SystemIcon } from '@/components/icons'
import { ImageRenderer } from '@/components/ui'
import getImageUrl from '@/utils/getImageUrl'
import { type CompatibilityReportReviewGame } from './reviewItem'

interface Props {
  game: CompatibilityReportReviewGame
}

export function GameInfoSection(props: Props) {
  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Game</h3>
      <div className="flex items-center gap-3">
        {props.game.imageUrl && (
          <ImageRenderer
            src={getImageUrl(props.game.imageUrl, props.game.title)}
            alt={props.game.title}
            width={48}
            height={48}
            className="object-cover rounded"
            unoptimized
          />
        )}
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{props.game.title}</p>
          <div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
            <SystemIcon systemKey={props.game.system.key} name={props.game.system.name} size="sm" />
            {props.game.system.name}
          </div>
        </div>
      </div>
    </div>
  )
}
