import { type z } from 'zod'
import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { assertCanVoteOnReports } from '@/server/policies/report-vote.policy'
import { type ReportVoteStore } from './report-vote.store'
import { HandheldVoteStore, PcVoteStore } from './report-vote.stores'
import type { ReportVoteResultSchema } from '../shared/report-vote.schemas'

export class ReportVoteService {
  constructor(
    private readonly store: ReportVoteStore,
    private readonly blocks: Pick<ReportBlockGuard, 'assertCanVote'>,
  ) {}

  userVote(reportId: string, userId: string): Promise<boolean | null> {
    return this.store.findVote(userId, reportId)
  }

  async vote(
    input: { reportId: string; value: boolean },
    voterId: string,
  ): Promise<z.output<typeof ReportVoteResultSchema>> {
    assertCanVoteOnReports({ isBanned: await this.store.isBanned(voterId) })
    const report = await this.store.reportAuthor(input.reportId)
    if (!report) return ResourceError.report(this.store.reportType).notFound()
    if (!(await this.store.userExists(voterId))) return ResourceError.user.notInDatabase(voterId)

    return this.store.transaction(async (store) => {
      const previousValue = await store.findVote(voterId, input.reportId)
      await this.blocks.assertCanVote(voterId, [report.authorId], {
        existing: previousValue,
        next: input.value,
      })

      let action: VoteAction
      if (previousValue === null) {
        await store.createVote(voterId, input.reportId, input.value)
        await store.updateCounts(input.reportId, { operation: 'create', value: input.value })
        action = 'created'
      } else if (previousValue === input.value) {
        await store.deleteVote(voterId, input.reportId)
        await store.updateCounts(input.reportId, { operation: 'delete', previous: previousValue })
        action = 'deleted'
      } else {
        await store.changeVote(voterId, input.reportId, input.value)
        await store.updateCounts(input.reportId, {
          operation: 'update',
          value: input.value,
          previous: previousValue,
        })
        action = 'updated'
      }

      await store.recordVoted({
        action,
        value: input.value,
        previousValue,
        voterId,
        reportId: input.reportId,
        authorId: report.authorId,
      })
      return { userVote: action === 'deleted' ? null : input.value }
    })
  }
}

export function createReportVoteService(
  prisma: PrismaRepositoryClient,
  reportType: ListingType,
  blocks: Pick<ReportBlockGuard, 'assertCanVote'>,
): ReportVoteService {
  const store = reportType === 'handheld' ? new HandheldVoteStore(prisma) : new PcVoteStore(prisma)
  return new ReportVoteService(store, blocks)
}
