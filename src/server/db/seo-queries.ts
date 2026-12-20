import { cacheLife, cacheTag } from 'next/cache'
import { prisma } from '@/server/db'
import { SeoRepository } from '@/server/repositories/seo.repository'

const SEO_CACHE_PROFILE = {
  RECORD: 'seo-record',
  REPORT: 'seo-report',
  SITEMAP: 'seo-sitemap',
  MISS: 'seo-miss',
} as const

const ADULT_GAME_TITLE = 'Adult game'

/** Link previews and search results look the same to every viewer, so adult games stay generic. */
function withoutAdultDetails<
  Game extends { title: string; imageUrl: string | null; isErotic: boolean },
>({ isErotic, ...game }: Game) {
  return isErotic ? { ...game, title: ADULT_GAME_TITLE, imageUrl: null } : game
}

const seo = new SeoRepository(prisma)

export async function getGameForSEO(id: string) {
  'use cache'

  const game = await seo.game(id)

  cacheTag('games', `game-${id}`)
  cacheLife(game ? SEO_CACHE_PROFILE.RECORD : SEO_CACHE_PROFILE.MISS)
  return game && withoutAdultDetails(game)
}

export async function getListingForSEO(id: string) {
  'use cache'

  const listing = await seo.handheldReport(id)

  cacheTag('listings', `listing-${id}`)
  if (listing) {
    cacheTag(
      `game-${listing.gameId}`,
      `device-${listing.deviceId}`,
      `emulator-${listing.emulatorId}`,
    )
  }

  cacheLife(listing ? SEO_CACHE_PROFILE.REPORT : SEO_CACHE_PROFILE.MISS)
  return listing && { ...listing, game: withoutAdultDetails(listing.game) }
}

export async function getPcListingForSEO(id: string) {
  'use cache'

  const listing = await seo.pcReport(id)

  cacheTag('pc-listings', `pc-listing-${id}`)
  if (listing) {
    const tags = [
      `game-${listing.gameId}`,
      `cpu-${listing.cpuId}`,
      `emulator-${listing.emulatorId}`,
    ]
    if (listing.gpuId) tags.push(`gpu-${listing.gpuId}`)
    cacheTag(...tags)
  }

  cacheLife(listing ? SEO_CACHE_PROFILE.REPORT : SEO_CACHE_PROFILE.MISS)
  return listing && { ...listing, game: withoutAdultDetails(listing.game) }
}

export async function getUserForSEO(id: string) {
  'use cache'

  const user = await seo.user(id)

  cacheTag('users', `user-${id}`)
  cacheLife(user ? SEO_CACHE_PROFILE.RECORD : SEO_CACHE_PROFILE.MISS)
  return user
}

export async function getApprovedGamesForSitemap(limit = 1000) {
  'use cache'

  const games = await seo.sitemapGames(limit)

  cacheLife(SEO_CACHE_PROFILE.SITEMAP)
  cacheTag('sitemap', 'games')
  return games
}

export async function getApprovedListingsForSitemap(limit = 500) {
  'use cache'

  const listings = await seo.sitemapHandheldReports(limit)

  cacheLife(SEO_CACHE_PROFILE.SITEMAP)
  cacheTag('sitemap', 'listings')
  return listings
}

export async function getApprovedPcListingsForSitemap(limit = 500) {
  'use cache'

  const listings = await seo.sitemapPcReports(limit)

  cacheLife(SEO_CACHE_PROFILE.SITEMAP)
  cacheTag('sitemap', 'pc-listings')
  return listings
}
