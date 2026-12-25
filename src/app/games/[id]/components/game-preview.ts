import { type getGameForSEO } from '@/server/db/seo-queries'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

type PublicGame = NonNullable<Awaited<ReturnType<typeof getGameForSEO>>>

/** The part of a game that is the same for every viewer, shown until the whole game has loaded. */
export function getGamePreview(game: PublicGame) {
  if (game.isErotic) return undefined

  return { title: game.title, cover: getGameImageUrl(game), systemName: game.system.name }
}

export type GamePreview = NonNullable<ReturnType<typeof getGamePreview>>
