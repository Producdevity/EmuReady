import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { TrustAction } from '@orm/client'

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
}
