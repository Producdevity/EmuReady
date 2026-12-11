'use client'

import { useUser } from '@clerk/nextjs'
import { useState } from 'react'
import { GenericCommentForm, GenericCommentThread } from '@/components/comments'
import { CHAR_LIMITS } from '@/data/constants'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import useVerifiedDeveloper from '@/hooks/useVerifiedDeveloper'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'score', label: 'Popular' },
] as const

type SortBy = (typeof SORT_OPTIONS)[number]['value']

interface Props {
  pcListingId: string
  pcListingOwnerId?: string
  emulatorId?: string
}

function PcCommentThread(props: Props) {
  const { user } = useUser()
  const [sortBy, setSortBy] = useState<SortBy>('newest')

  const pcListingsQuery = api.pcListings.getComments.useQuery(
    { pcListingId: props.pcListingId, sortBy },
    { enabled: !!props.pcListingId },
  )

  const userQuery = api.users.me.useQuery(undefined, {
    enabled: !!user,
  })

  const verifiedDeveloper = useVerifiedDeveloper(userQuery.data?.id ?? '', props.emulatorId ?? '')

  const utils = api.useUtils()
  const blockActions = useUserBlockActions()

  const createComment = api.pcListings.createComment.useMutation({
    onSuccess: () => refreshComments(),
  })

  const updateComment = api.pcListings.updateComment.useMutation({
    onSuccess: () => refreshComments(),
  })

  const voteComment = api.pcListings.voteComment.useMutation({
    onSuccess: () => utils.pcListings.getComments.invalidate({ pcListingId: props.pcListingId }),
  })

  const deleteComment = api.pcListings.deleteComment.useMutation({
    onSuccess: () => refreshComments(),
  })

  const pinCommentMutation = api.pcListings.pinComment.useMutation({
    onSuccess: () => refreshComments(),
  })

  const unpinCommentMutation = api.pcListings.unpinComment.useMutation({
    onSuccess: () => refreshComments(),
  })

  const refreshComments = () => {
    utils.pcListings.getComments.invalidate({ pcListingId: props.pcListingId }).catch(console.error)
  }

  const handlePinComment = async (params: { commentId: string; replaceExisting: boolean }) => {
    await pinCommentMutation.mutateAsync({
      pcListingId: props.pcListingId,
      commentId: params.commentId,
      replaceExisting: params.replaceExisting,
    })
  }

  const handleUnpinComment = async () => {
    await unpinCommentMutation.mutateAsync({ pcListingId: props.pcListingId })
  }

  const canPinComments = Boolean(
    userQuery.data?.role &&
      (hasRolePermission(userQuery.data.role, Role.MODERATOR) ||
        (userQuery.data.role === Role.DEVELOPER &&
          verifiedDeveloper.isVerifiedDeveloper &&
          props.emulatorId)),
  )

  const handleDelete = async (commentId: string) => {
    await deleteComment.mutateAsync({ commentId })
  }

  const handleCreateComment = async (data: {
    content: string
    parentId?: string
    humanVerificationToken?: string
  }) => {
    await createComment.mutateAsync({
      pcListingId: props.pcListingId,
      content: data.content,
      parentId: data.parentId,
      humanVerificationToken: data.humanVerificationToken,
    })
    trackEvent('comment_create', { report_type: 'pc', is_reply: Boolean(data.parentId) })
  }

  const handleUpdateComment = async (data: { commentId: string; content: string }) => {
    await updateComment.mutateAsync({
      commentId: data.commentId,
      content: data.content,
    })
  }

  return (
    <GenericCommentThread
      sortOptions={SORT_OPTIONS}
      sortBy={sortBy}
      comments={pcListingsQuery.data?.comments ?? []}
      isLoading={pcListingsQuery.isLoading}
      userRole={userQuery.data?.role}
      entityOwnerId={props.pcListingOwnerId}
      pinnedComment={pcListingsQuery.data?.pinnedComment ?? null}
      canPin={canPinComments}
      onPin={canPinComments ? handlePinComment : undefined}
      onUnpin={canPinComments ? handleUnpinComment : undefined}
      onRefresh={refreshComments}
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
          placeholder="Share your thoughts about this PC configuration..."
          maxLength={CHAR_LIMITS.COMMENT}
          onSubmit={handleCreateComment}
          onUpdate={handleUpdateComment}
          onSuccess={onSuccess}
          onCancel={onCancel}
          isCreating={createComment.isPending}
          isUpdating={updateComment.isPending}
        />
      )}
    />
  )
}

export default PcCommentThread
