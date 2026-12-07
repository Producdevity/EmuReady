import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { NotificationEventType, NotificationSubjectType, type Role } from '@orm'
import { NotificationOutboxRepository } from './notification-outbox.repository'

export async function recordRoleChanged(
  tx: PrismaRepositoryClient,
  input: { userId: string; actorId: string; oldRole: Role; newRole: Role },
): Promise<void> {
  await new NotificationOutboxRepository(tx).record({
    type: NotificationEventType.USER_ROLE_CHANGED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.USER,
    subjectId: input.userId,
    params: { oldRole: input.oldRole, newRole: input.newRole },
  })
}

export async function recordUserBanned(
  tx: PrismaRepositoryClient,
  input: { userId: string; actorId: string; expiresAt: Date | null },
): Promise<void> {
  await new NotificationOutboxRepository(tx).record({
    type: NotificationEventType.USER_BANNED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.USER,
    subjectId: input.userId,
    params: { expiresAt: input.expiresAt?.toISOString() ?? null },
  })
}

export async function recordUserUnbanned(
  tx: PrismaRepositoryClient,
  input: { userId: string; actorId: string },
): Promise<void> {
  await new NotificationOutboxRepository(tx).record({
    type: NotificationEventType.USER_UNBANNED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.USER,
    subjectId: input.userId,
    params: {},
  })
}
