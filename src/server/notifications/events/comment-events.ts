import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { NotificationEventType } from '@orm'
import { NotificationOutboxRepository } from './notification-outbox.repository'
import { commentSubjectType, reportSubjectType } from './report-subjects'

interface CommentCreatedInput {
  listingType: ListingType
  reportId: string
  commentId: string
  parentId: string | null
  userId: string
}

interface CommentVotedInput {
  listingType: ListingType
  commentId: string
  userId: string
  value: boolean
}

// Call inside the transaction that creates the comment.
export async function recordCommentCreated(
  tx: PrismaRepositoryClient,
  input: CommentCreatedInput,
): Promise<void> {
  const events = new NotificationOutboxRepository(tx)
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

// Call inside the vote transaction, only for the user's first vote on the comment.
export async function recordCommentVoted(
  tx: PrismaRepositoryClient,
  input: CommentVotedInput,
): Promise<void> {
  await new NotificationOutboxRepository(tx).record({
    type: NotificationEventType.COMMENT_VOTED,
    actorId: input.userId,
    subjectType: commentSubjectType(input.listingType),
    subjectId: input.commentId,
    params: { value: input.value },
  })
}
