import getImageUrl from '@/utils/getImageUrl'
import { type Game } from '@orm'

function getGameImageUrl(game: Game): string {
  const displayImageUrl = game.boxartUrl ?? game.bannerUrl ?? game.imageUrl

  return getImageUrl(displayImageUrl, game.title)
}

export default getGameImageUrl
