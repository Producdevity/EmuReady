import { type AnnouncementNotificationType } from '@/features/notifications/shared/notification-events.schemas'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { NotificationEventType, NotificationSubjectType } from '@orm'
import { NotificationEventRepository } from './notification-event.repository'

// Call inside the transaction that creates the stable release.
export async function recordReleasePublished(
  tx: PrismaRepositoryClient,
  input: { releaseId: string; versionName: string; actorId: string },
): Promise<void> {
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.RELEASE_PUBLISHED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.RELEASE,
    subjectId: input.releaseId,
    params: { versionName: input.versionName },
  })
}

export async function recordAnnouncement(
  prisma: PrismaRepositoryClient,
  input: {
    actorId: string
    notificationType: AnnouncementNotificationType
    title: string
    message: string
    actionUrl: string | null
  },
): Promise<void> {
  await new NotificationEventRepository(prisma).record({
    type: NotificationEventType.ANNOUNCEMENT,
    actorId: input.actorId,
    subjectType: null,
    subjectId: null,
    params: {
      notificationType: input.notificationType,
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl,
    },
  })
}
