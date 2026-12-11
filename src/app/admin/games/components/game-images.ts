import { type GameImageType } from '@/types/models'

export interface GameWithImages {
  title: string
  boxartUrl?: string | null
  bannerUrl?: string | null
  imageUrl?: string | null
}

interface GameImage {
  type: GameImageType
  label: string
  url: string
}

export function getGameImages(game: GameWithImages): GameImage[] {
  return [
    { type: 'boxart' as const, label: 'Box Art', url: game.boxartUrl },
    { type: 'banner' as const, label: 'Banner', url: game.bannerUrl },
    { type: 'main' as const, label: 'Main Image', url: game.imageUrl },
  ].flatMap((image) => (image.url ? [{ ...image, url: image.url }] : []))
}
