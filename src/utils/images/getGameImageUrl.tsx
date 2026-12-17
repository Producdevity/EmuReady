import getImageUrl from '@/utils/getImageUrl'
import { type Game } from '@orm'

function getGameImageUrl(
  game: Pick<Game, 'boxartUrl' | 'bannerUrl' | 'imageUrl' | 'title'>,
): string {
  const displayImageUrl = game.boxartUrl ?? game.bannerUrl ?? game.imageUrl

  return getImageUrl(displayImageUrl, game.title)
}

export default getGameImageUrl
