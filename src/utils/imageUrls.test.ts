import { describe, expect, it, vi } from 'vitest'
import getImageUrl from './getImageUrl'
import getSafePlaceholderImageUrl from './getSafePlaceholderImageUrl'
import {
  getGameImageUrlValidationError,
  getImageRenderMode,
  getSizedImageUrl,
  isKnownGameImageProviderUrl,
} from './imageUrls'

describe('imageUrls', () => {
  it.each([
    [
      'https://media.rawg.io/media/games/cc1/a.jpg',
      'https://media.rawg.io/media/resize/1280/-/games/cc1/a.jpg',
    ],
    [
      'https://media.rawg.io/media/screenshots/f0f/b.jpeg',
      'https://media.rawg.io/media/resize/1280/-/screenshots/f0f/b.jpeg',
    ],
    [
      'https://cdn.thegamesdb.net/images/original/boxart/front/1-1.png',
      'https://cdn.thegamesdb.net/images/large/boxart/front/1-1.png',
    ],
  ])('uses a smaller version of %s', (original, sized) => {
    expect(getSizedImageUrl(original)).toBe(sized)
  })

  it.each([
    'https://media.rawg.io/media/crop/600/400/games/cc1/a.jpg',
    'https://cdn.thegamesdb.net/images/thumb/boxart/front/1-1.png',
    'https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg',
    'https://example.com/images/original/a.png',
    '/uploads/games/a.jpg',
  ])('leaves %s as it is', (src) => {
    expect(getSizedImageUrl(src)).toBe(src)
  })

  it('uses Next Image for local paths and configured remote hosts', () => {
    expect(getImageRenderMode('/uploads/games/image.jpg')).toBe('next-image')
    expect(getImageRenderMode('https://media.rawg.io/media/games/example.jpg')).toBe('next-image')
  })

  it('treats the configured R2 uploads host as a next-image host', async () => {
    vi.stubEnv('NEXT_PUBLIC_R2_UPLOADS_PUBLIC_BASE_URL', 'https://media.test.emuready.com')
    vi.resetModules()
    try {
      const { getImageRenderMode } = await import('./imageUrls')
      expect(getImageRenderMode('https://media.test.emuready.com/uploads/games/abc.jpg')).toBe(
        'next-image',
      )
    } finally {
      vi.unstubAllEnvs()
      vi.resetModules()
    }
  })

  it('uses native browser image rendering for arbitrary HTTPS hosts', () => {
    expect(getImageRenderMode('https://example.com/image.jpg')).toBe('external-img')
  })

  it('rejects unsupported URL forms for app image rendering', () => {
    expect(getImageRenderMode('http://example.com/image.jpg')).toBe('invalid')
    expect(getImageRenderMode('//example.com/image.jpg')).toBe('invalid')
    expect(getImageRenderMode('not-a-url')).toBe('invalid')
  })

  it('classifies Next image hosts separately from game image providers', () => {
    expect(getImageRenderMode('https://img.clerk.com/avatar.png')).toBe('next-image')
    expect(isKnownGameImageProviderUrl('https://img.clerk.com/avatar.png')).toBe(false)
    expect(isKnownGameImageProviderUrl('https://images.igdb.com/igdb/image/upload/game.jpg')).toBe(
      true,
    )
  })

  it.each([
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/header.jpg?t=1',
    'https://cdn1.epicgames.com/offer/fn/blade',
    'https://cdn2.unrealengine.com/egs-rocketleague.jpg',
    'https://images.gog-statics.com/cover.jpg',
  ])('knows the store that serves %s', (url) => {
    expect(isKnownGameImageProviderUrl(url)).toBe(true)
  })

  it.each([
    'localhost',
    'localhost.',
    'app.localhost',
    'app.localhost.',
    '127.0.0.1',
    '0177.0.0.1',
    '2130706433',
    '127.1',
    '10.0.0.5',
    '10.1',
    '172.16.0.5',
    '192.168.1.20',
    '[::1]',
    '[::ffff:127.0.0.1]',
    '[::ffff:7f00:1]',
    '[2002:0a00:1::]',
    '[fc00::1]',
    '[fd00::1]',
    '[fe80::1]',
  ])('blocks the private address %s', (host) => {
    expect(getImageRenderMode(`https://${host}/image.jpg`)).toBe('invalid')
  })

  it('does not block a public address inside IPv6', () => {
    expect(getImageRenderMode('https://[::ffff:8.8.8.8]/image.jpg')).toBe('external-img')
  })

  it('returns user-facing validation errors for unsafe game image URLs', () => {
    expect(getGameImageUrlValidationError('')).toBeNull()
    expect(getGameImageUrlValidationError('https://example.com/image.jpg')).toBeNull()
    expect(getGameImageUrlValidationError('http://example.com/image.jpg')).toBe(
      'Image URL must use HTTPS.',
    )
    expect(getGameImageUrlValidationError('https://127.0.0.1/image.jpg')).toBe(
      'Image URL cannot point to localhost or a private network address.',
    )
    expect(getGameImageUrlValidationError('https://localhost./image.jpg')).toBe(
      'Image URL cannot point to localhost or a private network address.',
    )
    expect(getGameImageUrlValidationError('https://[::ffff:127.0.0.1]/image.jpg')).toBe(
      'Image URL cannot point to localhost or a private network address.',
    )
    expect(getGameImageUrlValidationError('https://example.com/image.svg')).toBe(
      'SVG game images are not allowed.',
    )
  })
})

it('shows a placeholder with the title instead of a missing or unsafe image', () => {
  const placeholder = getSafePlaceholderImageUrl('Game')

  for (const url of [
    null,
    'http://example.com/a.jpg',
    '//example.com/a.jpg',
    'https://127.0.0.1/a.jpg',
    'not-a-url',
  ]) {
    expect(getImageUrl(url, 'Game')).toBe(placeholder)
  }
  expect(getImageUrl(' https://example.com/a.jpg ', 'Game')).toBe('https://example.com/a.jpg')
})
