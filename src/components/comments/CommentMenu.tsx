'use client'

import { Ban, Pencil, Pin, PinOff, Trash2 } from 'lucide-react'
import { ActionMenu, ActionMenuItem, useConfirmDialog } from '@/components/ui'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { canDeleteComment, canEditComment } from '@/utils/permissions'
import { type AnyComment, type CommentContext } from './types'

interface Props {
  comment: AnyComment
  context: CommentContext
  onEdit: () => void
}

export function CommentMenu(props: Props) {
  const confirm = useConfirmDialog()
  const { comment, context } = props
  const { viewerId, viewerRole, pinning, pinnedCommentId } = context
  const author = comment.user

  const canEdit = canEditComment(viewerRole, author.id, viewerId)
  const canDelete = canDeleteComment(viewerRole, author.id, viewerId)
  const canBlock = Boolean(viewerId) && author.id !== viewerId
  const isPinned = pinnedCommentId === comment.id
  if (!canEdit && !canDelete && !canBlock && !pinning) return null

  async function attempt(action: () => Promise<unknown>, failure: string) {
    try {
      await action()
    } catch (error) {
      toast.error(`${failure}: ${getErrorMessage(error)}`)
    }
  }

  async function handleDelete() {
    const confirmed = await confirm({
      title: 'Delete Comment',
      description: 'Are you sure you want to delete this comment?',
      confirmText: 'Delete',
      confirmVariant: 'danger',
    })
    if (confirmed) await attempt(() => context.onDelete(comment.id), 'Failed to delete comment')
  }

  async function handlePin({ pin }: NonNullable<CommentContext['pinning']>) {
    const replaceExisting = Boolean(pinnedCommentId)
    const confirmed = await confirm(
      replaceExisting
        ? {
            title: 'Replace Pinned Comment',
            description: 'A different comment is pinned. Unpin it and pin this one instead?',
            confirmText: 'Replace',
          }
        : {
            title: 'Pin Comment',
            description: 'Pin this comment to the top of the discussion?',
            confirmText: 'Pin',
          },
    )
    if (!confirmed) return
    await attempt(() => pin({ commentId: comment.id, replaceExisting }), 'Failed to pin comment')
  }

  async function handleUnpin({ unpin }: NonNullable<CommentContext['pinning']>) {
    const confirmed = await confirm({
      title: 'Unpin Comment',
      description: 'Do you want to unpin this comment?',
      confirmText: 'Unpin',
    })
    if (confirmed) await attempt(unpin, 'Failed to unpin comment')
  }

  return (
    <ActionMenu label="Comment actions" variant="ghost" className="-mt-2 -mr-2 size-10 text-soft">
      {canEdit && <ActionMenuItem icon={Pencil} label="Edit comment" onSelect={props.onEdit} />}
      {pinning && (
        <ActionMenuItem
          icon={isPinned ? PinOff : Pin}
          label={isPinned ? 'Unpin comment' : 'Pin comment'}
          onSelect={() => void (isPinned ? handleUnpin(pinning) : handlePin(pinning))}
        />
      )}
      {canBlock && (
        <ActionMenuItem
          icon={Ban}
          label={`Block ${author.name ?? 'this user'}`}
          onSelect={() => context.onBlockUser(author)}
        />
      )}
      {canDelete && (
        <ActionMenuItem
          icon={Trash2}
          label="Delete comment"
          isDanger
          onSelect={() => void handleDelete()}
        />
      )}
    </ActionMenu>
  )
}
