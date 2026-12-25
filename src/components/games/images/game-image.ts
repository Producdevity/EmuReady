import { getGameImageUrlValidationError, isKnownGameImageProviderUrl } from '@/utils/imageUrls'

/** An image of a game on one of the services that can be searched. */
export interface FoundImage {
  url: string
  label: string
}

export type GameImageKey = 'imageUrl' | 'boxartUrl' | 'bannerUrl'

export type GameImages = Record<GameImageKey, string>

export const GAME_IMAGE_KEYS = ['imageUrl', 'boxartUrl', 'bannerUrl'] as const

export const GAME_IMAGE_LABELS: Record<GameImageKey, string> = {
  imageUrl: 'Cover',
  boxartUrl: 'Box art',
  bannerUrl: 'Banner',
}

/** The server only takes other addresses from users who may edit every game. */
export function getImageAddressError(address: string, canUseAnyAddress: boolean): string | null {
  const url = address.trim()
  if (!url) return null
  const error = getGameImageUrlValidationError(url)
  if (error) return error
  if (canUseAnyAddress || isKnownGameImageProviderUrl(url)) return null
  return 'Choose an image from a search, or use an address from RAWG, TheGamesDB, IGDB, Nintendo, Steam, Epic Games or GOG.'
}
