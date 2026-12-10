import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { Prisma, TrustAction } from '@orm/client'

interface UnpaidUsersFilter {
  clerkIds: string[]
  createdBefore: Date
  unpaidSince: Date
}

export class MonthlyBonusRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async findUnpaidUserIds(filter: UnpaidUsersFilter): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: {
        clerkId: { in: filter.clerkIds },
        createdAt: { lte: filter.createdBefore },
        trustActionLogs: {
          none: {
            action: TrustAction.MONTHLY_ACTIVE_BONUS,
            createdAt: { gte: filter.unpaidSince },
          },
        },
      },
      select: { id: true },
    })
    return users.map((user) => user.id)
  }

  /** The lock makes a second run wait, so it sees a bonus that the first run just paid. */
  async lockUnpaidUser(userId: string, unpaidSince: Date): Promise<boolean> {
    await this.prisma.$queryRaw(
      Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`,
    )
    const paid = await this.prisma.trustActionLog.findFirst({
      where: {
        userId,
        action: TrustAction.MONTHLY_ACTIVE_BONUS,
        createdAt: { gte: unpaidSince },
      },
      select: { id: true },
    })
    return paid === null
  }
}
