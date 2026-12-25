'use client'

import { useUser } from '@clerk/nextjs'
import { CommentForm, CommentThread, type CommentUser } from '@/components/comments'
import { LoadError, Section } from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import useVerifiedDeveloper from '@/hooks/useVerifiedDeveloper'
import { trackEvent, type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { type CommentSort, type NewReportComment, useReportComments } from './useReportComments'

const SORT_OPTIONS: { value: CommentSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'popular', label: 'Popular' },
]

interface Props {
  reportType: ReportType
  reportId: string
  reportOwnerId: string | null
  emulatorId: string
  onBlockUser: (author: CommentUser) => void
  onCommentsChange: () => void
}

export function ReportCommentThread(props: Props) {
  const clerk = useUser()
  const userQuery = api.users.me.useQuery(undefined, { enabled: Boolean(clerk.user) })
  const verifiedDeveloper = useVerifiedDeveloper(userQuery.data?.id ?? '', props.emulatorId)
  const comments = useReportComments(props.reportType, props.reportId)

  const role = userQuery.data?.role
  const canPin =
    roleIncludesRole(role, Role.MODERATOR) ||
    (role === Role.DEVELOPER && verifiedDeveloper.isVerifiedDeveloper)

  async function createComment(comment: NewReportComment) {
    await comments.create(comment)
    props.onCommentsChange()
    trackEvent('comment_create', {
      report_type: props.reportType,
      is_reply: Boolean(comment.parentId),
    })
  }

  if (comments.error && !comments.thread) {
    return (
      <Section title="Comments">
        <LoadError
          title="The comments could not be loaded"
          error={comments.error}
          onRetry={comments.retry}
          isRetrying={comments.isRetrying}
        />
      </Section>
    )
  }

  return (
    <CommentThread
      sortOptions={SORT_OPTIONS}
      sortBy={comments.sortBy}
      onSortChange={comments.setSortBy}
      comments={comments.thread?.comments ?? []}
      pinnedComment={comments.thread?.pinnedComment ?? null}
      totalCount={comments.thread?.total ?? 0}
      hasMore={comments.thread?.hasMore ?? false}
      isLoadingMore={comments.isLoadingMore}
      onLoadMore={comments.loadMore}
      isLoading={comments.isLoading}
      viewerId={userQuery.data?.id}
      viewerRole={role}
      ownerId={props.reportOwnerId ?? undefined}
      pinning={canPin ? { pin: comments.pin, unpin: comments.unpin } : undefined}
      postedCommentId={comments.postedCommentId}
      onRefresh={comments.refresh}
      onVote={comments.vote}
      onDelete={async (commentId) => {
        await comments.remove(commentId)
        props.onCommentsChange()
      }}
      onBlockUser={props.onBlockUser}
      renderForm={(form) => (
        <CommentForm
          {...form}
          maxLength={CHAR_LIMITS.COMMENT}
          onSubmit={createComment}
          onUpdate={comments.edit}
          isSaving={comments.isSaving}
        />
      )}
    />
  )
}
