export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp'] as const
export type ImageExtension = (typeof IMAGE_EXTENSIONS)[number]

export const IMAGE_EXTENSION_REGEX = /\.(jpg|jpeg|png|gif|webp)$/i
export const IMAGE_FILENAME_REGEX = /^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|gif|webp)$/i

const KNOWN_IMAGE_CDN_PATTERNS = [
  /^https:\/\/images\.igdb\.com\//,
  /^https:\/\/assets\.nintendo\.com\//,
  /^https:\/\/cdn\.cloudflare\.steamstatic\.com\//,
  /^https:\/\/media\.rawg\.io\//,
  /^https:\/\/cdn\.thegamesdb\.net\//,
  /^https:\/\/images\.launchbox-app\.com\//,
  /^https:\/\/steamcdn-a\.akamaihd\.net\//,
  /^https:\/\/img\.youtube\.com\//,
  /^https:\/\/i\.imgur\.com\//,
]

export function isValidImageUrl(url: string, requireHttps = false): boolean {
  try {
    const urlObj = new URL(url)
    const allowedProtocols = requireHttps ? ['https:'] : ['http:', 'https:']

    if (!allowedProtocols.includes(urlObj.protocol)) {
      return false
    }

    if (IMAGE_EXTENSION_REGEX.test(urlObj.pathname)) {
      return true
    }

    if (KNOWN_IMAGE_CDN_PATTERNS.some((pattern) => pattern.test(url))) {
      return true
    }

    const pathLower = urlObj.pathname.toLowerCase()
    const hasImagePath =
      pathLower.includes('/image/') ||
      pathLower.includes('/images/') ||
      pathLower.includes('/img/') ||
      pathLower.includes('/upload/') ||
      pathLower.includes('/media/')

    const hasImageParams =
      url.includes('f_auto') ||
      url.includes('q_auto') ||
      url.includes('format=') ||
      url.includes('width=') ||
      url.includes('height=')

    return hasImagePath || hasImageParams
  } catch {
    return false
  }
}

export function isValidImageFilename(filename: string): boolean {
  return IMAGE_FILENAME_REGEX.test(filename)
}
