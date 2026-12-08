import { type NotificationParams } from '@/features/notifications/shared/notification-params.schemas'
import {
  isInAppEnabledByDefault,
  NOTIFICATION_CATEGORY_BY_TYPE,
  preferenceAliasType,
} from '@/features/notifications/shared/notification-types'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { ROLE_HIERARCHY } from '@/utils/permission-system'
import { type NotificationType } from '@orm'
import { insertNotifications } from '@orm/sql'
import { isNotificationStaff } from '../preferences/notification-preference.policy'

export type NotificationAudience =
  | { kind: 'users'; userIds: readonly string[] }
  | { kind: 'game_followers' | 'device' | 'soc'; targetId: string }
  | { kind: 'staff' | 'entitled' | 'all' }

// Audiences defined by a query rather than a short list of users. They can reach tens of
// thousands of people, so they are written in chunks instead of one transaction.
export function isBulkAudience(audience: NotificationAudience): boolean {
  return audience.kind !== 'users' && audience.kind !== 'staff'
}

export interface NotificationDraft {
  eventId: string
  audience: NotificationAudience
  type: NotificationType
  groupKey: string | null
  params: NotificationParams
  actorId: string | null
  applyBanFilter: boolean
  applyBlockFilter: boolean
  skipBannedActor: boolean
  mutedListingId: string | null
  mutedPcListingId: string | null
}

// The staff audience. A staff recipient also still hears from an actor who blocked them, as in
// UserBlockRepository.hiddenUserIds.
const STAFF_ROLES = ROLE_HIERARCHY.filter(isNotificationStaff)

export class NotificationRecipientRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  // Writes the whole audience in one statement. Returns how many notifications were created or
  // merged. claimedAttempts is the attempt count of the worker's claim on the event.
  async insert(draft: NotificationDraft, claimedAttempts: number): Promise<number> {
    const audience = draft.audience
    if (audience.kind === 'users' && audience.userIds.length === 0) return 0
    const chunk = await this.insertChunk(draft, claimedAttempts, null, null)
    return chunk.count
  }

  // Writes the audience in separately committed chunks, so a large audience never runs inside
  // one long transaction. beforeChunk runs before each chunk and throws to stop.
  async insertInChunks(
    draft: NotificationDraft,
    claimedAttempts: number,
    chunkSize: number,
    beforeChunk: () => Promise<void>,
  ): Promise<number> {
    let total = 0
    let afterUserId: string | null = null
    for (;;) {
      await beforeChunk()
      const chunk = await this.insertChunk(draft, claimedAttempts, afterUserId, chunkSize)
      total += chunk.count
      if (chunk.candidateCount < chunkSize || chunk.lastCandidateId === null) return total
      afterUserId = chunk.lastCandidateId
    }
  }

  private async insertChunk(
    draft: NotificationDraft,
    claimedAttempts: number,
    afterUserId: string | null,
    chunkSize: number | null,
  ) {
    const audience = draft.audience
    const rows = await this.prisma.$queryRawTyped(
      insertNotifications(
        draft.eventId,
        audience.kind,
        audience.kind === 'users' ? [...audience.userIds] : [],
        'targetId' in audience ? audience.targetId : null,
        draft.type,
        NOTIFICATION_CATEGORY_BY_TYPE[draft.type],
        draft.groupKey,
        draft.params,
        draft.actorId,
        draft.applyBanFilter,
        draft.applyBlockFilter,
        STAFF_ROLES,
        draft.mutedListingId,
        draft.mutedPcListingId,
        afterUserId,
        chunkSize,
        draft.skipBannedActor,
        claimedAttempts,
        isInAppEnabledByDefault(draft.type),
        preferenceAliasType(draft.type),
      ),
    )
    return {
      count: rows[0]?.count ?? 0,
      candidateCount: rows[0]?.candidateCount ?? 0,
      lastCandidateId: rows[0]?.lastCandidateId ?? null,
    }
  }
}
