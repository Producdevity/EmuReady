import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { ApprovalStatus, NotificationEventType, NotificationSubjectType } from '@orm'
import { NotificationEventRepository } from './notification-event.repository'

// Call inside the transaction that changes the game's status. Only a change to APPROVED or
// REJECTED of a game someone submitted notifies.
export async function recordGameSubmissionReviewed(
  tx: PrismaRepositoryClient,
  input: {
    gameId: string
    submittedBy: string | null
    actorId: string
    oldStatus: ApprovalStatus
    newStatus: ApprovalStatus
  },
): Promise<void> {
  if (input.submittedBy === null || input.oldStatus === input.newStatus) return
  if (input.newStatus !== ApprovalStatus.APPROVED && input.newStatus !== ApprovalStatus.REJECTED) {
    return
  }
  await new NotificationEventRepository(tx).record({
    type: NotificationEventType.GAME_SUBMISSION_REVIEWED,
    actorId: input.actorId,
    subjectType: NotificationSubjectType.GAME,
    subjectId: input.gameId,
    params: { status: input.newStatus },
  })
}
