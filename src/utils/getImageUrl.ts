import { type Nullable } from '@/types/utils'
import getSafePlaceholderImageUrl from './getSafePlaceholderImageUrl'
import { getImageRenderMode } from './imageUrls'

function getImageUrl(url: Nullable<string>, title?: string | null): string {
  if (!url) return getSafePlaceholderImageUrl(title)

  const trimmedUrl = url.trim()
  if (getImageRenderMode(trimmedUrl) !== 'invalid') return trimmedUrl

  return getSafePlaceholderImageUrl(title ?? null)
}

export default getImageUrl
