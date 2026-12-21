import { TRPCError } from '@trpc/server'
import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import { type GetUserBansSchema } from '@/schemas/userBan'
import {
  type PrismaRepositoryClient,
  PrismaWriteRepository,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import {
  AUTHOR_LISTING_REPORT_INCLUDE,
  AUTHOR_PC_LISTING_REPORT_INCLUDE,
  USER_BAN_REPORTS_LIMIT,
} from '@/server/persistence/user-ban-reports.prisma'
import {
  activeBanWhere,
  USER_BAN_DETAILS_INCLUDE,
  userBansWhere,
} from '@/server/persistence/user-bans.prisma'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { Prisma } from '@orm/client'

type WriteContext = 'create' | 'update' | 'lift'

export function appendBanNote(notes: string | null, note: string) {
  return notes ? `${notes}\n\n${note}` : note
}

export class UserBansRepository extends PrismaWriteRepository<WriteContext> {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async stats() {
    const [total, active, expired, permanent, temporary] = await Promise.all([
      this.prisma.userBan.count(),
      this.prisma.userBan.count({ where: activeBanWhere() }),
      this.prisma.userBan.count({ where: { isActive: true, expiresAt: { lt: new Date() } } }),
      this.prisma.userBan.count({ where: { isActive: true, expiresAt: null } }),
      this.prisma.userBan.count({ where: { isActive: true, expiresAt: { not: null } } }),
    ])

    return { total, active, expired, permanent, temporary }
  }

  async status(userId: string) {
    const ban = await this.prisma.userBan.findFirst({
      where: { userId, ...activeBanWhere() },
      include: USER_BAN_DETAILS_INCLUDE,
    })
    return { isBanned: ban !== null, ban }
  }

  byId(id: string) {
    return this.prisma.userBan.findUnique({ where: { id }, include: USER_BAN_DETAILS_INCLUDE })
  }

  async userRole(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    })
    return user?.role ?? null
  }

  async list(input: z.output<typeof GetUserBansSchema>) {
    const pagination = resolvePagination(input)
    const where = userBansWhere(input)

    const [bans, total] = await Promise.all([
      this.prisma.userBan.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: {
          [input.sortField ?? 'createdAt']: input.sortDirection ?? Prisma.SortOrder.desc,
        },
        include: USER_BAN_DETAILS_INCLUDE,
      }),
      this.prisma.userBan.count({ where }),
    ])

    return { bans, pagination: paginationResult(total, pagination) }
  }

  create(data: Prisma.UserBanUncheckedCreateInput) {
    return this.executeWrite(
      () => this.prisma.userBan.create({ data, include: USER_BAN_DETAILS_INCLUDE }),
      'create',
    )
  }

  update(id: string, data: Prisma.UserBanUncheckedUpdateInput) {
    return this.executeWrite(
      () => this.prisma.userBan.update({ where: { id }, data, include: USER_BAN_DETAILS_INCLUDE }),
      'update',
    )
  }

  /** Returns null when the ban was no longer active. */
  async lift(id: string, unbannedById: string, liftNote?: string) {
    const ban = await this.prisma.userBan.findUnique({ where: { id }, select: { notes: true } })
    if (!ban) return ResourceError.userBan.notFound()

    const { count } = await this.executeWrite(
      () =>
        this.prisma.userBan.updateMany({
          where: { id, isActive: true },
          data: {
            isActive: false,
            unbannedById,
            unbannedAt: new Date(),
            notes: liftNote ? appendBanNote(ban.notes, `Unban notes: ${liftNote}`) : ban.notes,
          },
        }),
      'lift',
    )
    return count === 0 ? null : this.byId(id)
  }

  /** A ban that is not lifted keeps its nullified votes nullified, expired or not. */
  async hasOtherVoteNullifyingBan(userId: string, banId: string) {
    const count = await this.prisma.userBan.count({
      where: { userId, id: { not: banId }, isActive: true, votesNullified: true },
    })
    return count > 0
  }

  async authorReports(authorId: string) {
    const [listingReports, pcListingReports] = await Promise.all([
      this.prisma.listingReport.findMany({
        where: { listing: { authorId, ...NOT_DELETED } },
        include: AUTHOR_LISTING_REPORT_INCLUDE,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: USER_BAN_REPORTS_LIMIT,
      }),
      this.prisma.pcListingReport.findMany({
        where: { pcListing: { authorId, ...NOT_DELETED } },
        include: AUTHOR_PC_LISTING_REPORT_INCLUDE,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: USER_BAN_REPORTS_LIMIT,
      }),
    ])
    return { listingReports, pcListingReports }
  }

  protected translateWriteError(error: unknown, context: WriteContext): never {
    if (error instanceof TRPCError) throw error
    if (isPrismaError(error, PRISMA_ERROR_CODES.TRANSACTION_FAILED)) throw error
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
      return ResourceError.userBan.notFound()
    }
    return AppError.databaseError(`user ban ${context}`, error instanceof Error ? error : undefined)
  }
}
