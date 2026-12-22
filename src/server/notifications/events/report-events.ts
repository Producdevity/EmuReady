import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import {
  ApprovalStatus,
  NotificationEventType,
  type ReportDeletionReason,
  type ReportStatus,
} from '@orm'
import {
  NotificationEventRepository,
  oncePerActorAndSubject,
} from './notification-event.repository'
import { reportSubjectType } from './report-subjects'
import { type VoteAction, voteNotifies } from './vote-actions'

interface ReportDecisionInput {
  reportType: ListingType
  reportId: string
  actorId: string
  status: ApprovalStatus
  reason: string | null
}

// Call inside the transaction that changes the report status. The author hears about every
// decision made by someone else, and every approval publishes the report. A reset to pending
// notifies nobody.
export async function recordReportDecision(
  tx: PrismaRepositoryClient,
  input: ReportDecisionInput,
): Promise<void> {
  if (input.status === ApprovalStatus.PENDING) return
  const events = new NotificationEventRepository(tx)
  const subject = {
    actorId: input.actorId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
  }
  if (input.status === ApprovalStatus.REJECTED) {
    await events.record({
      type: NotificationEventType.LISTING_REJECTED,
      ...subject,
      params: { reason: input.reason },
    })
    return
  }
  await events.record({ type: NotificationEventType.LISTING_APPROVED, ...subject, params: {} })
  await recordReportPublished(tx, input)
}

export async function recordReportDeleted(
  tx: PrismaRepositoryClient,
  input: {
    reportType: ListingType
    reportId: string
    actorId: string
    reason: ReportDeletionReason
  },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.LISTING_DELETED,
    actorId: input.actorId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
    params: { reason: input.reason },
  })
}

// Call inside the transaction that makes a report public: on creation when it is approved at once,
// or on approval. Followers, device and SoC owners hear about a report once, however often it is
// rejected and approved again: the worker sends the notices for the first of these events only.
export async function recordReportPublished(
  tx: PrismaRepositoryClient,
  input: { reportType: ListingType; reportId: string; actorId: string },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.LISTING_PUBLISHED,
    actorId: input.actorId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
    params: {},
  })
}

// Call inside the transaction that creates the developer verification.
export async function recordDeveloperVerified(
  tx: PrismaRepositoryClient,
  input: { reportType: ListingType; reportId: string; actorId: string },
): Promise<void> {
  const event = {
    type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
    actorId: input.actorId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
    params: {},
  }
  await new NotificationEventRepository(tx).record(event, oncePerActorAndSubject(event))
}

// Call inside the transaction that creates the abuse report.
export async function recordAbuseReportCreated(
  tx: PrismaRepositoryClient,
  input: { reportType: ListingType; reportId: string; abuseReportId: string; reporterId: string },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.ABUSE_REPORT_CREATED,
    actorId: input.reporterId,
    subjectType: reportSubjectType(input.reportType),
    subjectId: input.reportId,
    params: { abuseReportId: input.abuseReportId },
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
  await new NotificationEventRepository(tx).record({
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

// Call inside the vote transaction with what the vote did.
export async function recordReportVoted(
  tx: PrismaRepositoryClient,
  input: {
    listingId: string
    listingType: ListingType
    userId: string
    action: VoteAction
    value: boolean
  },
): Promise<void> {
  if (!voteNotifies(input.action)) return
  const event = {
    type: NotificationEventType.LISTING_VOTED,
    actorId: input.userId,
    subjectType: reportSubjectType(input.listingType),
    subjectId: input.listingId,
    params: { value: input.value },
  }
  await new NotificationEventRepository(tx).record(event, oncePerActorAndSubject(event))
}
