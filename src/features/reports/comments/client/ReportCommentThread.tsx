'use client'

import { useUser } from '@clerk/nextjs'
import { type CommentUser, GenericCommentForm, GenericCommentThread } from '@/components/comments'
import { CHAR_LIMITS } from '@/data/constants'
import useVerifiedDeveloper from '@/hooks/useVerifiedDeveloper'
import { trackEvent, type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import {
  type CommentSort,
  type NewReportComment,
  type ReportComments,
  useHandheldReportComments,
  usePcReportComments,
} from './useReportComments'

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
  return props.reportType === 'handheld' ? (
    <HandheldCommentThread {...props} />
  ) : (
    <PcCommentThread {...props} />
  )
}

function HandheldCommentThread(props: Props) {
  return <CommentThreadView {...props} comments={useHandheldReportComments(props.reportId)} />
}

function PcCommentThread(props: Props) {
  return <CommentThreadView {...props} comments={usePcReportComments(props.reportId)} />
}

interface ViewProps extends Props {
  comments: ReportComments
}

function CommentThreadView(props: ViewProps) {
  const clerk = useUser()
  const userQuery = api.users.me.useQuery(undefined, { enabled: Boolean(clerk.user) })
  const verifiedDeveloper = useVerifiedDeveloper(userQuery.data?.id ?? '', props.emulatorId)
  const comments = props.comments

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

  return (
    <GenericCommentThread
      sortOptions={SORT_OPTIONS}
      sortBy={comments.sortBy}
      onSortChange={comments.setSortBy}
      comments={comments.thread?.comments ?? []}
      totalCount={comments.thread?.total ?? 0}
      hasMore={comments.thread?.hasMore ?? false}
      isLoadingMore={comments.isLoadingMore}
      onLoadMore={comments.loadMore}
      isLoading={comments.isLoading}
      userRole={role}
      entityOwnerId={props.reportOwnerId ?? undefined}
      pinnedComment={comments.thread?.pinnedComment ?? null}
      canPin={canPin}
      onPin={
        canPin
          ? async (pin) => {
              await comments.pin(pin)
            }
          : undefined
      }
      onUnpin={
        canPin
          ? async () => {
              await comments.unpin()
            }
          : undefined
      }
      onRefresh={comments.refresh}
      onVote={comments.vote}
      onDelete={async (commentId) => {
        await comments.remove(commentId)
        props.onCommentsChange()
      }}
      currentUserId={userQuery.data?.id}
      onBlockUser={props.onBlockUser}
      renderForm={(form) => (
        <GenericCommentForm
          parentId={form.parentId}
          editingComment={form.editingComment}
          placeholder="Write your comment..."
          maxLength={CHAR_LIMITS.COMMENT}
          onSubmit={createComment}
          onUpdate={async (edit) => {
            await comments.edit(edit)
          }}
          onSuccess={form.onSuccess}
          onCancel={form.onCancel}
          isCreating={comments.isCreating}
          isUpdating={comments.isEditing}
        />
      )}
    />
  )
}
