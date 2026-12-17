import type { TgdbGame, TgdbSearchGamesOutput } from '@/schemas/tgdb'

export function extractBoxartUrl(
  game: Pick<TgdbGame, 'id'>,
  searchResponse: TgdbSearchGamesOutput,
): string | null {
  const gameId = game.id.toString()
  const boxartImages = searchResponse.include?.boxart?.data[gameId]

  if (!boxartImages || boxartImages.length === 0) return null

  // Get the first boxart image
  const boxart = boxartImages[0]
  if (!boxart) return null

  let baseUrl = searchResponse.include?.boxart?.base_url?.thumb
  if (baseUrl && !baseUrl.endsWith('/')) baseUrl += '/'
  if (!baseUrl) return null

  return `${baseUrl}${boxart.filename}`
}
