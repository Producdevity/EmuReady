import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { ApprovalStatus, NotificationEventType, type ReportStatus } from '@orm'
import { NotificationOutboxRepository } from './notification-outbox.repository'
import { reportSubjectType } from './report-subjects'

interface ReportDecisionInput {
  reportType: ListingType
  reportId: string
  actorId: string
  status: ApprovalStatus
  reason: string | null
}

// Call inside the transaction that changes the report status. A reset to pending notifies nobody.
export async function recordReportDecision(
  tx: PrismaRepositoryClient,
  input: ReportDecisionInput,
): Promise<void> {
  if (input.status === ApprovalStatus.PENDING) return
  const events = new NotificationOutboxRepository(tx)
  const subject = {
    actorId: input.actorId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
  }
  await (input.status === ApprovalStatus.APPROVED
    ? events.record({ type: NotificationEventType.LISTING_APPROVED, ...subject, params: {} })
    : events.record({
        type: NotificationEventType.LISTING_REJECTED,
        ...subject,
        params: { reason: input.reason },
      }))
}

// Call inside the transaction that creates the developer verification.
export async function recordDeveloperVerified(
  tx: PrismaRepositoryClient,
  input: { reportType: ListingType; reportId: string; actorId: string },
): Promise<void> {
  await new NotificationOutboxRepository(tx).record({
    type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
    actorId: input.actorId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
    params: {},
  })
}

// Call inside the transaction that moves an abuse report to a final status.
export async function recordAbuseReportResolved(
  tx: PrismaRepositoryClient,
  input: {
    reportType: ListingType
    reportId: string
    abuseReportId: string
    reporterId: string
    actorId: string
    status: ReportStatus
  },
): Promise<void> {
  await new NotificationOutboxRepository(tx).record({
    type: NotificationEventType.ABUSE_REPORT_RESOLVED,
    actorId: input.actorId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
    params: {
      abuseReportId: input.abuseReportId,
      reporterId: input.reporterId,
      status: input.status,
    },
  })
}

// Call inside the vote transaction. Removing a vote notifies nobody.
export async function recordReportVoted(
  tx: PrismaRepositoryClient,
  input: {
    listingId: string
    listingType: ListingType
    userId: string
    action: 'created' | 'updated' | 'deleted'
    value: boolean
  },
): Promise<void> {
  if (input.action === 'deleted') return
  await new NotificationOutboxRepository(tx).record({
    type: NotificationEventType.LISTING_VOTED,
    actorId: input.userId,
    subjectType: reportSubjectType(input.listingType),
    subjectId: input.listingId,
    params: { value: input.value },
  })
}
