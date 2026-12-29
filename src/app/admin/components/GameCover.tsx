import { Cover } from '@/components/ui'
import getImageUrl from '@/utils/getImageUrl'

interface Props {
  game: {
    title: string
    boxartUrl?: string | null
    imageUrl: string | null
    bannerUrl?: string | null
  }
  size?: 'sm' | 'md'
  className?: string
}

export function GameCover(props: Props) {
  const { game } = props
  const url = game.boxartUrl ?? game.imageUrl ?? game.bannerUrl

  return (
    <Cover
      title={game.title}
      src={url ? getImageUrl(url, game.title) : null}
      size={props.size ?? 'sm'}
      className={props.className}
    />
  )
}
