import getGameImageUrl from './getGameImageUrl'

/** Null for a game without a picture, so `Cover` can show its own stand-in. */
export function getGameCoverUrl(game: Parameters<typeof getGameImageUrl>[0]): string | null {
  return game.boxartUrl || game.bannerUrl || game.imageUrl ? getGameImageUrl(game) : null
}
