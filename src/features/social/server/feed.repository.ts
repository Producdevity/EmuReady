import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import {
  paginationResult,
  resolvePagination,
  type ResolvedPagination,
} from '@/server/utils/pagination'
import { type Prisma } from '@orm/client'
import { newestFirst } from './persistence/connections.prisma'
import {
  type FeedInput,
  type FeedViewer,
  feedKey,
  feedWhere,
  handheldSelect,
  ownHardwareWhere,
  pcSelect,
} from './persistence/feed.prisma'

type FeedKey = Prisma.ListingGetPayload<{ select: typeof feedKey }>
type FeedWhere = ReturnType<typeof feedWhere>

function mergeReports<H extends FeedKey, P extends FeedKey>(handheld: H[], pc: P[]) {
  return [
    ...handheld.map((data): { type: 'listing'; data: H } => ({ type: 'listing', data })),
    ...pc.map((data): { type: 'pcListing'; data: P } => ({ type: 'pcListing', data })),
  ].sort(
    (a, b) =>
      b.data.createdAt.getTime() - a.data.createdAt.getTime() ||
      b.data.id.localeCompare(a.data.id) ||
      a.type.localeCompare(b.type),
  )
}

export class FeedRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async feed(viewer: FeedViewer, input: FeedInput) {
    const hidden = await new UserBlockRepository(this.prisma).hiddenUserIds(viewer.id)
    const where = feedWhere(viewer, input.scope, hidden)
    const page = resolvePagination(input)
    if (input.isOwnHardware) {
      const own = { ...where, ...ownHardwareWhere(viewer.id) }
      const [items, total] = await Promise.all([
        this.reports(own, 'listing', page),
        this.prisma.listing.count({ where: own }),
      ])
      return { items, pagination: paginationResult(total, page) }
    }
    const [items, handheld, pc] = await Promise.all([
      this.reports(where, input.type, page),
      input.type === 'pcListing' ? 0 : this.prisma.listing.count({ where }),
      input.type === 'listing' ? 0 : this.prisma.pcListing.count({ where }),
    ])
    return { items, pagination: paginationResult(handheld + pc, page) }
  }

  private async reports(where: FeedWhere, type: FeedInput['type'], page: ResolvedPagination) {
    if (type === 'all' && page.skip) return this.mixedPage(where, page)
    const query = { where, orderBy: newestFirst, skip: page.skip, take: page.take }
    const [handheld, pc] = await Promise.all([
      type === 'pcListing'
        ? []
        : this.prisma.listing.findMany({ ...query, select: handheldSelect }),
      type === 'listing' ? [] : this.prisma.pcListing.findMany({ ...query, select: pcSelect }),
    ])
    return mergeReports(handheld, pc).slice(0, page.take)
  }

  private async mixedPage(where: FeedWhere, page: ResolvedPagination) {
    const keys = { where, orderBy: newestFirst, take: page.skip + page.take, select: feedKey }
    const [handheld, pc] = await Promise.all([
      this.prisma.listing.findMany(keys),
      this.prisma.pcListing.findMany(keys),
    ])
    const rows = mergeReports(handheld, pc).slice(page.skip, keys.take)
    const handheldIds = rows.filter((row) => row.type === 'listing').map((row) => row.data.id)
    const pcIds = rows.filter((row) => row.type === 'pcListing').map((row) => row.data.id)
    const [reports, pcReports] = await Promise.all([
      handheldIds.length
        ? this.prisma.listing.findMany({
            where: { ...where, id: { in: handheldIds } },
            select: handheldSelect,
          })
        : [],
      pcIds.length
        ? this.prisma.pcListing.findMany({
            where: { ...where, id: { in: pcIds } },
            select: pcSelect,
          })
        : [],
    ])
    return mergeReports(reports, pcReports)
  }
}
