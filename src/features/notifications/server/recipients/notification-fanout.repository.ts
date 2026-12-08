import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { claimNotificationFanout, deleteStaleNotificationFanouts } from '@orm/sql'
import { type ReportSubjectType } from './notification-subject.repository'

// Claims on a report's new-report notices: the event holding a report's claim sends them.
export class NotificationFanoutRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  // Returns whether this event holds the claim: it took it now, took it over from a FAILED event,
  // or took it on an earlier attempt.
  async claim(
    subjectType: ReportSubjectType,
    subjectId: string,
    eventId: string,
  ): Promise<boolean> {
    const [row] = await this.prisma.$queryRawTyped(
      claimNotificationFanout(subjectType, subjectId, eventId),
    )
    return row?.held === true
  }

  // Deletes the claims of deleted reports and of FAILED events; returns the number deleted.
  async deleteStale(batchSize: number): Promise<number> {
    const [row] = await this.prisma.$queryRawTyped(deleteStaleNotificationFanouts(batchSize))
    return row?.count ?? 0
  }
}
