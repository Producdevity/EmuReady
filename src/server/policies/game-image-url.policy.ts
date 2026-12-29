import { keys } from 'remeda'
import { AppError } from '@/lib/errors'
import { canUseAnyGameImageUrl } from '@/utils/game-image-access'
import { getGameImageUrlValidationError, isKnownGameImageProviderUrl } from '@/utils/imageUrls'
import { type Role } from '@orm'

type GameImageField = 'imageUrl' | 'boxartUrl' | 'bannerUrl'

type GameImageInput = Partial<Record<GameImageField, string | null | undefined>>

type Actor = {
  role: Role
  permissions?: string[] | null
}

const GAME_IMAGE_FIELD_LABELS: Record<GameImageField, string> = {
  imageUrl: 'cover image URL',
  boxartUrl: 'box art URL',
  bannerUrl: 'banner image URL',
}

export function assertGameImageUrlsAllowed(input: GameImageInput, actor: Actor): void {
  const canUseArbitraryUrls = canUseAnyGameImageUrl(actor)

  for (const field of keys(GAME_IMAGE_FIELD_LABELS)) {
    const value = input[field]
    if (!value) continue

    const validationError = getGameImageUrlValidationError(value)
    if (validationError) {
      AppError.badRequest(`Invalid ${GAME_IMAGE_FIELD_LABELS[field]}: ${validationError}`)
    }

    if (isKnownGameImageProviderUrl(value)) continue
    if (canUseArbitraryUrls) continue

    AppError.forbidden()
  }
}
