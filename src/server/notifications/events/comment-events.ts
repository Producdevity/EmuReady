import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { NotificationEventType } from '@orm'
import {
  NotificationEventRepository,
  oncePerActorAndSubject,
} from './notification-event.repository'
import { commentSubjectType, reportSubjectType } from './report-subjects'
import { type VoteAction, voteNotifies } from './vote-actions'

// Call inside the transaction that creates the comment.
export async function recordCommentCreated(
  tx: PrismaRepositoryClient,
  input: {
    listingType: ListingType
    reportId: string
    commentId: string
    parentId: string | null
    userId: string
  },
): Promise<void> {
  const events = new NotificationEventRepository(tx)
  const subject = {
    actorId: input.userId,
    subjectType: reportSubjectType(input.listingType),
    subjectId: input.reportId,
  }
  await (input.parentId
    ? events.record({
        type: NotificationEventType.COMMENT_REPLIED,
        ...subject,
        params: { commentId: input.commentId, parentId: input.parentId },
      })
    : events.record({
        type: NotificationEventType.LISTING_COMMENTED,
        ...subject,
        params: { commentId: input.commentId },
      }))
}

// Call inside the vote transaction with what the vote did.
export async function recordCommentVoted(
  tx: PrismaRepositoryClient,
  input: {
    listingType: ListingType
    commentId: string
    userId: string
    action: VoteAction
    value: boolean
  },
): Promise<void> {
  if (!voteNotifies(input.action)) return
  const event = {
    type: NotificationEventType.COMMENT_VOTED,
    actorId: input.userId,
    subjectType: commentSubjectType(input.listingType),
    subjectId: input.commentId,
    params: { value: input.value },
  }
  await new NotificationEventRepository(tx).record(event, oncePerActorAndSubject(event))
}
