import { AppError, ResourceError } from '@/lib/errors'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { calculateOffset, paginate } from '@/server/utils/pagination'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { blockBetweenWhere } from '@/server/utils/user-block-filters'
import { Prisma } from '@orm/client'

const BLOCKED_USER_SELECT = {
  id: true,
  name: true,
  profileImage: true,
  role: true,
  trustScore: true,
} satisfies Prisma.UserSelect

const BLOCK_ROW_SELECT = {
  id: true,
  createdAt: true,
  blocked: { select: BLOCKED_USER_SELECT },
} satisfies Prisma.UserBlockSelect

const BLOCK_PAIR_SELECT = {
  blockerId: true,
  blockedId: true,
} satisfies Prisma.UserBlockSelect

type WriteContext = 'block' | 'unblock'

export interface BlockListQuery {
  page: number
  limit: number
  search?: string
}

export interface BlockRelation {
  viewerBlockedTarget: boolean
  targetBlockedViewer: boolean
}

export class UserBlockRepository extends PrismaWriteRepository<WriteContext> {
  protected translateWriteError(error: unknown, action: WriteContext): never {
    if (isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION)) {
      throw ResourceError.user.notFound()
    }
    throw AppError.databaseError(`user ${action}`, error instanceof Error ? error : undefined)
  }

  async hiddenUserIds(viewerId: string): Promise<string[]> {
    const rows = await this.prisma.userBlock.findMany({
      where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
      select: BLOCK_PAIR_SELECT,
    })
    const ids = new Set<string>()
    for (const row of rows) ids.add(row.blockerId === viewerId ? row.blockedId : row.blockerId)
    return [...ids]
  }

  async relation(viewerId: string, targetId: string): Promise<BlockRelation> {
    const rows = await this.prisma.userBlock.findMany({
      where: blockBetweenWhere(viewerId, [targetId]),
      select: BLOCK_PAIR_SELECT,
    })
    return {
      viewerBlockedTarget: rows.some((row) => row.blockerId === viewerId),
      targetBlockedViewer: rows.some((row) => row.blockedId === viewerId),
    }
  }

  async existsBetween(userId: string, otherUserIds: readonly string[]): Promise<boolean> {
    if (otherUserIds.length === 0) return false
    const row = await this.prisma.userBlock.findFirst({
      where: blockBetweenWhere(userId, otherUserIds),
      select: { id: true },
    })
    return row !== null
  }

  /** Blocking also ends follows and friend relationships in both directions. */
  block(blockerId: string, blockedId: string) {
    return this.executeWrite(
      () =>
        this.inTransaction(async (tx) => {
          const pair = [
            { senderId: blockerId, receiverId: blockedId },
            { senderId: blockedId, receiverId: blockerId },
          ]
          await tx.userRelationship.deleteMany({ where: { OR: pair } })
          await tx.userFollow.deleteMany({
            where: {
              OR: [
                { followerId: blockerId, followingId: blockedId },
                { followerId: blockedId, followingId: blockerId },
              ],
            },
          })
          return tx.userBlock.upsert({
            where: { blockerId_blockedId: { blockerId, blockedId } },
            create: { blockerId, blockedId },
            update: {},
            select: { id: true },
          })
        }),
      'block',
    )
  }

  unblock(blockerId: string, blockedId: string) {
    return this.executeWrite(
      () => this.prisma.userBlock.deleteMany({ where: { blockerId, blockedId } }),
      'unblock',
    )
  }

  async listBlocked(blockerId: string, query: BlockListQuery) {
    const where: Prisma.UserBlockWhereInput = {
      blockerId,
      ...(query.search
        ? { blocked: { name: { contains: query.search, mode: Prisma.QueryMode.insensitive } } }
        : {}),
    }
    const [rows, total] = await Promise.all([
      this.prisma.userBlock.findMany({
        where,
        select: BLOCK_ROW_SELECT,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: calculateOffset({ page: query.page }, query.limit),
        take: query.limit,
      }),
      this.prisma.userBlock.count({ where }),
    ])
    return {
      items: rows.map((row) => ({ id: row.id, createdAt: row.createdAt, receiver: row.blocked })),
      pagination: paginate({ total, page: query.page, limit: query.limit }),
    }
  }

  async counts(userId: string) {
    const [blocking, blockedBy] = await Promise.all([
      this.prisma.userBlock.count({ where: { blockerId: userId } }),
      this.prisma.userBlock.count({ where: { blockedId: userId } }),
    ])
    return { blocking, blockedBy }
  }

  private inTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if ('$transaction' in this.prisma) return this.prisma.$transaction(operation)
    return operation(this.prisma)
  }
}
