import { isValidImageUrl as validateImageUrl } from '@/utils/imageValidation'
import type { GameImageOption } from '@/types/tgdb'

const TYPE_DISPLAY_NAMES: Record<string, string> = {
  boxart: 'Box Art',
  fanart: 'Fan Art',
  banner: 'Banner',
  screenshot: 'Screenshot',
  clearlogo: 'Clear Logo',
  titlescreen: 'Title Screen',
}

export function getImageDisplayName(image: GameImageOption): string {
  const typeName = TYPE_DISPLAY_NAMES[image.type] || image.type
  return `${typeName} - ${image.gameName}`
}

export function isValidImageUrl(url: string): boolean {
  return validateImageUrl(url, true) // TGDB requires HTTPS
}
