import { type TransactionOnlyClient } from '@/server/persistence/prisma.repository'
import { NotificationEventType, NotificationSubjectType, type Role } from '@orm'
import { NotificationEventRepository } from './notification-event.repository'

export async function recordRoleChanged(
  tx: TransactionOnlyClient,
  input: { userId: string; actorId: string; oldRole: Role; newRole: Role },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.USER_ROLE_CHANGED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.USER,
    subjectId: input.userId,
    params: { oldRole: input.oldRole, newRole: input.newRole },
  })
}

export async function recordUserBanned(
  tx: TransactionOnlyClient,
  input: { userId: string; actorId: string; expiresAt: Date | null },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.USER_BANNED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.USER,
    subjectId: input.userId,
    params: { expiresAt: input.expiresAt?.toISOString() ?? null },
  })
}

export async function recordUserUnbanned(
  tx: TransactionOnlyClient,
  input: { userId: string; actorId: string },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.USER_UNBANNED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.USER,
    subjectId: input.userId,
    params: {},
  })
}

export async function recordUserFlagCreated(
  tx: TransactionOnlyClient,
  input: { userId: string; reporterId: string; flagId: string },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.ABUSE_REPORT_CREATED,
    actorId: input.reporterId,
    subjectType: NotificationSubjectType.USER,
    subjectId: input.userId,
    params: { abuseReportId: input.flagId },
  })
}
