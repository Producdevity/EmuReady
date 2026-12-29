import getImageUrl from '@/utils/getImageUrl'
import { type Game } from '@orm'

function getGameImageUrl(
  game: Pick<Game, 'title'> & Partial<Pick<Game, 'boxartUrl' | 'bannerUrl' | 'imageUrl'>>,
): string {
  const displayImageUrl = game.boxartUrl ?? game.bannerUrl ?? game.imageUrl ?? null

  return getImageUrl(displayImageUrl, game.title)
}

export default getGameImageUrl
