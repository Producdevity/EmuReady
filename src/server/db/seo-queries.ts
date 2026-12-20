import { cacheLife, cacheTag } from 'next/cache'
import { publicReportsWhere } from '@/features/reports/server/report-visibility.policy'
import { prisma } from '@/server/db'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { ApprovalStatus } from '@orm/client'

const SEO_CACHE_PROFILE = {
  RECORD: 'seo-record',
  REPORT: 'seo-report',
  SITEMAP: 'seo-sitemap',
  MISS: 'seo-miss',
} as const

const ADULT_GAME_TITLE = 'Adult game'

const SEO_GAME_SELECT = { title: true, imageUrl: true, isErotic: true } as const

/** Link previews and search results look the same to every viewer, so adult games stay generic. */
function withoutAdultDetails<
  Game extends { title: string; imageUrl: string | null; isErotic: boolean },
>({ isErotic, ...game }: Game) {
  return isErotic ? { ...game, title: ADULT_GAME_TITLE, imageUrl: null } : game
}

const NO_ADULT_GAMES = adultGamesWhere(false)

export async function getGameForSEO(id: string) {
  'use cache'

  const game = await prisma.game.findUnique({
    where: { id },
    select: {
      id: true,
      ...SEO_GAME_SELECT,
      system: { select: { name: true } },
    },
  })

  cacheTag('games', `game-${id}`)
  cacheLife(game ? SEO_CACHE_PROFILE.RECORD : SEO_CACHE_PROFILE.MISS)
  return game && withoutAdultDetails(game)
}

export async function getListingForSEO(id: string) {
  'use cache'

  const listing = await prisma.listing.findFirst({
    where: { id, ...publicReportsWhere() },
    select: {
      id: true,
      gameId: true,
      deviceId: true,
      emulatorId: true,
      notes: true,
      createdAt: true,
      game: { select: SEO_GAME_SELECT },
      device: {
        select: {
          modelName: true,
          brand: { select: { name: true } },
        },
      },
      emulator: { select: { name: true } },
      performance: { select: { label: true, rank: true } },
      author: { select: { name: true } },
    },
  })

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

  const listing = await prisma.pcListing.findFirst({
    where: { id, ...publicReportsWhere() },
    select: {
      id: true,
      gameId: true,
      cpuId: true,
      gpuId: true,
      emulatorId: true,
      notes: true,
      createdAt: true,
      game: { select: SEO_GAME_SELECT },
      cpu: {
        select: {
          modelName: true,
          brand: { select: { name: true } },
        },
      },
      gpu: {
        select: {
          modelName: true,
          brand: { select: { name: true } },
        },
      },
      emulator: { select: { name: true } },
      performance: { select: { label: true, rank: true } },
      author: { select: { name: true } },
    },
  })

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

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, profileImage: true },
  })

  cacheTag('users', `user-${id}`)
  cacheLife(user ? SEO_CACHE_PROFILE.RECORD : SEO_CACHE_PROFILE.MISS)
  return user
}

export async function getApprovedGamesForSitemap(limit = 1000) {
  'use cache'

  const games = await prisma.game.findMany({
    where: { status: ApprovalStatus.APPROVED, ...NO_ADULT_GAMES },
    select: { id: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })

  cacheLife(SEO_CACHE_PROFILE.SITEMAP)
  cacheTag('sitemap', 'games')
  return games
}

export async function getApprovedListingsForSitemap(limit = 500) {
  'use cache'

  const listings = await prisma.listing.findMany({
    where: { ...publicReportsWhere(), game: NO_ADULT_GAMES },
    select: { id: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })

  cacheLife(SEO_CACHE_PROFILE.SITEMAP)
  cacheTag('sitemap', 'listings')
  return listings
}

export async function getApprovedPcListingsForSitemap(limit = 500) {
  'use cache'

  const listings = await prisma.pcListing.findMany({
    where: { ...publicReportsWhere(), game: NO_ADULT_GAMES },
    select: { id: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })

  cacheLife(SEO_CACHE_PROFILE.SITEMAP)
  cacheTag('sitemap', 'pc-listings')
  return listings
}
