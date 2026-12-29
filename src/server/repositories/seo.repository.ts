import { publicReportsWhere } from '@/features/reports/server/report-visibility.policy'
import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  SEO_EMULATOR_SELECT,
  SEO_GAME_RECORD_SELECT,
  SEO_HANDHELD_REPORT_SELECT,
  SEO_PC_REPORT_SELECT,
  SEO_USER_SELECT,
  SITEMAP_ENTRY_SELECT,
  SITEMAP_GAMES_WHERE,
  SITEMAP_ORDER,
  sitemapReportsWhere,
} from '@/server/persistence/seo.prisma'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { Prisma } from '@orm/client'

export class SeoRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  game(id: string) {
    return this.prisma.game.findUnique({ where: { id }, select: SEO_GAME_RECORD_SELECT })
  }

  report(reportType: ListingType, id: string) {
    return reportType === 'handheld' ? this.handheldReport(id) : this.pcReport(id)
  }

  user(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: SEO_USER_SELECT })
  }

  emulators() {
    return this.prisma.emulator.findMany({
      select: SEO_EMULATOR_SELECT,
      orderBy: [{ listings: { _count: Prisma.SortOrder.desc } }, { id: Prisma.SortOrder.asc }],
    })
  }

  sitemapGames(limit: number) {
    return this.prisma.game.findMany({
      where: SITEMAP_GAMES_WHERE,
      select: SITEMAP_ENTRY_SELECT,
      orderBy: [...SITEMAP_ORDER],
      take: limit,
    })
  }

  sitemapReports(reportType: ListingType, limit: number) {
    const query = {
      where: sitemapReportsWhere(),
      select: SITEMAP_ENTRY_SELECT,
      orderBy: [...SITEMAP_ORDER],
      take: limit,
    }
    return reportType === 'handheld'
      ? this.prisma.listing.findMany(query)
      : this.prisma.pcListing.findMany(query)
  }

  private async handheldReport(id: string) {
    const report = await this.prisma.listing.findFirst({
      where: { id, ...publicReportsWhere() },
      select: SEO_HANDHELD_REPORT_SELECT,
    })
    if (!report) return null
    const { device, deviceId, ...shared } = report
    const name = brandedName(device)
    return {
      ...shared,
      hardware: { description: name, name, ratedPart: name, cacheTags: [`device-${deviceId}`] },
    }
  }

  private async pcReport(id: string) {
    const report = await this.prisma.pcListing.findFirst({
      where: { id, ...publicReportsWhere() },
      select: SEO_PC_REPORT_SELECT,
    })
    if (!report) return null
    const { cpu, cpuId, gpu, gpuId, ...shared } = report
    const processor = brandedName(cpu)
    const graphics = graphicsLabel(gpu)
    return {
      ...shared,
      hardware: {
        ratedPart: graphics,
        description: `${processor} with ${graphics}`,
        name: `${processor} / ${graphics}`,
        cacheTags: gpuId ? [`cpu-${cpuId}`, `gpu-${gpuId}`] : [`cpu-${cpuId}`],
      },
    }
  }
}
