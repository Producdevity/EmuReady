import { ImageRenderer } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'

interface Props {
  game: RouterOutput['games']['search']['games'][number]
}

export function GameSearchRow(props: Props) {
  return (
    <>
      <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-well">
        <ImageRenderer
          src={getGameImageUrl(props.game)}
          alt=""
          fill
          sizes="40px"
          className="object-cover"
        />
      </span>
      <span className="min-w-0 flex-1 large-text:min-w-1/2">
        <span className="line-clamp-2 font-semibold">{props.game.title}</span>
        <span className="block truncate text-sm text-soft">{props.game.systemName}</span>
      </span>
      <span className="shrink-0 text-sm text-soft">
        {props.game.reportCount > 0
          ? formatCountLabel('report', props.game.reportCount)
          : 'No reports yet'}
      </span>
    </>
  )
}
