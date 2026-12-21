import { ImageRenderer } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'

interface Props {
  game: RouterOutput['games']['search'][number]
}

export function GameSearchRow(props: Props) {
  return (
    <>
      <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-gray-200 dark:bg-gray-700">
        <ImageRenderer
          src={getGameImageUrl(props.game)}
          alt=""
          fill
          sizes="40px"
          className="object-cover"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-white">
          {props.game.title}
        </span>
        <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
          {props.game.systemName}
        </span>
      </span>
      <span className="shrink-0 text-xs font-medium text-gray-600 dark:text-gray-300">
        {props.game.reportCount > 0
          ? formatCountLabel('report', props.game.reportCount)
          : 'No reports yet'}
      </span>
    </>
  )
}
