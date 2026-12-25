import { cacheLife, cacheTag } from 'next/cache'
import { type ListingType } from '@/schemas/common'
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
  Game extends {
    title: string
    imageUrl: string | null
    boxartUrl: string | null
    bannerUrl: string | null
    isErotic: boolean
  },
>(game: Game) {
  if (!game.isErotic) return game
  return { ...game, title: ADULT_GAME_TITLE, imageUrl: null, boxartUrl: null, bannerUrl: null }
}

const seo = new SeoRepository(prisma)

export async function getGameForSEO(id: string) {
  'use cache'

  const game = await seo.game(id)

  cacheTag('games', `game-${id}`)
  cacheLife(game ? SEO_CACHE_PROFILE.RECORD : SEO_CACHE_PROFILE.MISS)
  return game && withoutAdultDetails(game)
}

const REPORT_CACHE_TAGS: Record<ListingType, { list: string; record: string }> = {
  handheld: { list: 'listings', record: 'listing' },
  pc: { list: 'pc-listings', record: 'pc-listing' },
}

export async function getReportForSEO(reportType: ListingType, id: string) {
  'use cache'

  const report = await seo.report(reportType, id)
  const tags = REPORT_CACHE_TAGS[reportType]

  cacheTag(tags.list, `${tags.record}-${id}`)
  if (report) {
    cacheTag(`game-${report.gameId}`, `emulator-${report.emulatorId}`, ...report.hardware.cacheTags)
  }

  cacheLife(report ? SEO_CACHE_PROFILE.REPORT : SEO_CACHE_PROFILE.MISS)
  return report && { ...report, game: withoutAdultDetails(report.game) }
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

export async function getApprovedReportsForSitemap(reportType: ListingType, limit = 500) {
  'use cache'

  const reports = await seo.sitemapReports(reportType, limit)

  cacheLife(SEO_CACHE_PROFILE.SITEMAP)
  cacheTag('sitemap', REPORT_CACHE_TAGS[reportType].list)
  return reports
}
