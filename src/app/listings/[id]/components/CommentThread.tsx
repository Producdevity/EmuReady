'use client'

import { useUser } from '@clerk/nextjs'
import { useState } from 'react'
import { GenericCommentForm, GenericCommentThread } from '@/components/comments'
import { CHAR_LIMITS } from '@/data/constants'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import useVerifiedDeveloper from '@/hooks/useVerifiedDeveloper'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { type RouterInput } from '@/types/trpc'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'popular', label: 'Popular' },
] as const

type SortBy = (typeof SORT_OPTIONS)[number]['value']

interface Props {
  listingId: string
  listingOwnerId?: string
  emulatorId?: string
}

function CommentThread(props: Props) {
  const { user } = useUser()
  const [sortBy, setSortBy] = useState<SortBy>('newest')

  const listingsQuery = api.listings.getSortedComments.useQuery(
    { listingId: props.listingId, sortBy },
    { enabled: !!props.listingId },
  )

  const userQuery = api.users.me.useQuery(undefined, {
    enabled: !!user,
  })

  const verifiedDeveloper = useVerifiedDeveloper(userQuery.data?.id ?? '', props.emulatorId ?? '')

  const utils = api.useUtils()
  const blockActions = useUserBlockActions()

  const createComment = api.listings.createComment.useMutation({
    onSuccess: () => {
      refreshData()
    },
  })

  const editComment = api.listings.editComment.useMutation({
    onSuccess: () => {
      refreshData()
    },
  })

  const voteComment = api.listings.voteComment.useMutation({
    onSuccess: () => utils.listings.getSortedComments.invalidate({ listingId: props.listingId }),
  })

  const deleteComment = api.listings.deleteComment.useMutation({
    onSuccess: () => {
      refreshData()
    },
  })

  const pinCommentMutation = api.listings.pinComment.useMutation({
    onSuccess: () => {
      refreshData()
    },
  })

  const unpinCommentMutation = api.listings.unpinComment.useMutation({
    onSuccess: () => {
      refreshData()
    },
  })

  const refreshData = () => {
    utils.listings.getSortedComments.invalidate({ listingId: props.listingId }).catch(console.error)
  }

  const handlePinComment = async (params: { commentId: string; replaceExisting: boolean }) => {
    await pinCommentMutation.mutateAsync({
      listingId: props.listingId,
      commentId: params.commentId,
      replaceExisting: params.replaceExisting,
    })
  }

  const handleUnpinComment = async () => {
    await unpinCommentMutation.mutateAsync({ listingId: props.listingId })
  }

  const canPinComments = Boolean(
    userQuery.data?.role &&
    (hasRolePermission(userQuery.data.role, Role.MODERATOR) ||
      (userQuery.data.role === Role.DEVELOPER &&
        verifiedDeveloper.isVerifiedDeveloper &&
        props.emulatorId)),
  )

  const handleDelete = async (commentId: string) => {
    await deleteComment.mutateAsync({
      commentId,
    } satisfies RouterInput['listings']['deleteComment'])
  }

  const handleCreateComment = async (data: {
    content: string
    parentId?: string
    humanVerificationToken?: string
  }) => {
    await createComment.mutateAsync({
      listingId: props.listingId,
      content: data.content,
      parentId: data.parentId,
      humanVerificationToken: data.humanVerificationToken,
    } satisfies RouterInput['listings']['createComment'])
    trackEvent('comment_create', { report_type: 'handheld', is_reply: Boolean(data.parentId) })
  }

  const handleEditComment = async (data: { commentId: string; content: string }) => {
    await editComment.mutateAsync({
      commentId: data.commentId,
      content: data.content,
    } satisfies RouterInput['listings']['editComment'])
  }

  return (
    <div className="mt-6">
      <GenericCommentThread
        sortOptions={SORT_OPTIONS}
        sortBy={sortBy}
        comments={listingsQuery.data?.comments ?? []}
        isLoading={listingsQuery.isPending}
        userRole={userQuery.data?.role}
        entityOwnerId={props.listingOwnerId}
        pinnedComment={listingsQuery.data?.pinnedComment ?? null}
        canPin={canPinComments}
        onPin={canPinComments ? handlePinComment : undefined}
        onUnpin={canPinComments ? handleUnpinComment : undefined}
        onRefresh={refreshData}
        onVote={(commentId, isUpvote) => voteComment.mutateAsync({ commentId, value: isUpvote })}
        onDelete={handleDelete}
        currentUserId={userQuery.data?.id}
        onBlockUser={(author) => {
          blockActions.block(author).catch(console.error)
        }}
        onSortChange={setSortBy}
        renderForm={({ parentId, editingComment, onSuccess, onCancel }) => (
          <GenericCommentForm
            parentId={parentId}
            editingComment={editingComment}
            placeholder="Write your comment..."
            maxLength={CHAR_LIMITS.COMMENT}
            onSubmit={handleCreateComment}
            onUpdate={handleEditComment}
            onSuccess={onSuccess}
            onCancel={onCancel}
            isCreating={createComment.isPending}
            isUpdating={editComment.isPending}
          />
        )}
      />
    </div>
  )
}

export default CommentThread
