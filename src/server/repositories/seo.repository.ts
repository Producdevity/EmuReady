import { publicReportsWhere } from '@/features/reports/server/report-visibility.policy'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  SEO_GAME_RECORD_SELECT,
  SEO_HANDHELD_REPORT_SELECT,
  SEO_PC_REPORT_SELECT,
  SEO_USER_SELECT,
  SITEMAP_ENTRY_SELECT,
  SITEMAP_GAMES_WHERE,
  SITEMAP_ORDER,
  sitemapReportsWhere,
} from '@/server/persistence/seo.prisma'

export class SeoRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  game(id: string) {
    return this.prisma.game.findUnique({ where: { id }, select: SEO_GAME_RECORD_SELECT })
  }

  handheldReport(id: string) {
    return this.prisma.listing.findFirst({
      where: { id, ...publicReportsWhere() },
      select: SEO_HANDHELD_REPORT_SELECT,
    })
  }

  pcReport(id: string) {
    return this.prisma.pcListing.findFirst({
      where: { id, ...publicReportsWhere() },
      select: SEO_PC_REPORT_SELECT,
    })
  }

  user(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: SEO_USER_SELECT })
  }

  sitemapGames(limit: number) {
    return this.prisma.game.findMany({
      where: SITEMAP_GAMES_WHERE,
      select: SITEMAP_ENTRY_SELECT,
      orderBy: [...SITEMAP_ORDER],
      take: limit,
    })
  }

  sitemapHandheldReports(limit: number) {
    return this.prisma.listing.findMany({
      where: sitemapReportsWhere(),
      select: SITEMAP_ENTRY_SELECT,
      orderBy: [...SITEMAP_ORDER],
      take: limit,
    })
  }

  sitemapPcReports(limit: number) {
    return this.prisma.pcListing.findMany({
      where: sitemapReportsWhere(),
      select: SITEMAP_ENTRY_SELECT,
      orderBy: [...SITEMAP_ORDER],
      take: limit,
    })
  }
}
