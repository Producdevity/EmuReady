import { type ReportTrustTarget } from '@/features/reports/approval/shared/approval-trust.types'
import { PrismaRepository } from '@/server/persistence/prisma.repository'
import { TrustScoreRepository } from '@/server/repositories/trust-score.repository'
import { type Prisma } from '@orm'
import {
  deletionContributionWhere,
  statusContributionWhere,
} from './persistence/approval-trust.prisma'

type ReportTarget = Pick<ReportTrustTarget, 'reportId' | 'reportType'>

export class ApprovalTrustRepository extends PrismaRepository {
  private readonly scores: TrustScoreRepository

  constructor(transaction: Prisma.TransactionClient) {
    super(transaction)
    this.scores = new TrustScoreRepository(transaction)
  }

  statusContribution(authorId: string, target: ReportTarget): Promise<number> {
    return this.totalWeight(statusContributionWhere(authorId, target))
  }

  deletionContribution(authorId: string, target: ReportTarget): Promise<number> {
    return this.totalWeight(deletionContributionWhere(authorId, target))
  }

  appendReconciliation(
    authorId: string,
    entries: Omit<Prisma.TrustActionLogCreateManyInput, 'userId'>[],
  ): Promise<void> {
    return this.scores.appendActions(authorId, entries)
  }

  private async totalWeight(where: Prisma.TrustActionLogWhereInput): Promise<number> {
    const result = await this.prisma.trustActionLog.aggregate({ where, _sum: { weight: true } })
    return result._sum.weight ?? 0
  }
}
