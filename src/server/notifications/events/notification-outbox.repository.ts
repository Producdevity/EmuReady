import { notificationEventSchema, type NotificationEventInput } from '@/schemas/notification-events'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'

// Write side of the notification outbox. The notifications feature's worker processes the rows.
export class NotificationOutboxRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  // Call with the transaction client of the domain write the event describes.
  async record(input: NotificationEventInput): Promise<string> {
    const event = notificationEventSchema.parse(input)
    const row = await this.prisma.notificationEvent.create({
      data: {
        type: event.type,
        actorId: event.actorId,
        subjectType: event.subjectType,
        subjectId: event.subjectId,
        params: event.params,
      },
      select: { id: true },
    })
    return row.id
  }
}
