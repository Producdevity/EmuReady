'use client'

import { useUser } from '@clerk/nextjs'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Ban,
  MessageCircle,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
  Pin,
  PinOff,
} from 'lucide-react'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  Button,
  RoleBadge,
  useConfirmDialog,
  TranslatableMarkdown,
  LocalizedDate,
  Select,
  type SelectChoice,
} from '@/components/ui'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasRolePermission, canEditComment, canDeleteComment } from '@/utils/permissions'
import { Role } from '@orm'
import { CommentVotes } from './CommentVotes'

export interface CommentUser {
  id: string
  name: string | null
  profileImage: string | null
  role?: Role
}

export interface BaseComment {
  id: string
  content: string
  createdAt: Date
  updatedAt: Date
  isEdited: boolean
  deletedAt: Date | null
  score?: number | null
  userVote?: boolean | null
  user: CommentUser
}

export interface CommentWithReplies extends BaseComment {
  replies: BaseComment[]
  replyCount?: number
}

export type AnyComment = BaseComment | CommentWithReplies

export interface PinnedCommentData {
  comment: AnyComment
  isReply: boolean
  parentId: string | null
  pinnedBy?: CommentUser | null
  pinnedAt?: Date | null
}

interface Props<TSort extends string> {
  sortOptions: readonly SelectChoice<TSort>[]
  sortBy: TSort
  onSortChange: (sortBy: TSort) => void
  comments: CommentWithReplies[]
  /** Top-level comments across all pages, not counting a pinned one. */
  totalCount: number
  isLoading: boolean
  hasMore?: boolean
  isLoadingMore?: boolean
  onLoadMore?: () => void
  userRole?: Role
  currentUserId?: string
  entityOwnerId?: string
  pinnedComment?: PinnedCommentData | null
  canPin?: boolean
  onPin?: (params: { commentId: string; replaceExisting: boolean }) => Promise<void>
  onUnpin?: () => Promise<void>

  // Callbacks
  onRefresh: () => void
  onVote: (commentId: string, isUpvote: boolean) => Promise<unknown>
  onDelete: (commentId: string) => Promise<void>
  onBlockUser?: (user: CommentUser) => void

  // Form component
  renderForm: (props: {
    parentId?: string
    editingComment?: AnyComment
    onSuccess: () => void
    onCancel?: () => void
  }) => ReactNode
}

const REPLY_INDENT = 'ml-4 border-l-2 border-gray-200 dark:border-gray-700 pl-4'

export function GenericCommentThread<TSort extends string>(props: Props<TSort>) {
  const { user } = useUser()
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({})

  const confirm = useConfirmDialog()

  const handleDeleteComment = async (commentId: string) => {
    const confirmed = await confirm({
      title: 'Delete Comment',
      description: 'Are you sure you want to delete this comment?',
      confirmText: 'Delete',
    })

    if (!confirmed) return
    try {
      await props.onDelete(commentId)
    } catch (error) {
      toast.error(`Failed to delete comment: ${getErrorMessage(error)}`)
    }
  }

  const toggleCommentExpanded = (commentId: string) => {
    setExpandedComments((prev) => ({
      ...prev,
      [commentId]: !prev[commentId],
    }))
  }

  const isCommentExpanded = (commentId: string, comment: AnyComment) => {
    if (expandedComments[commentId] !== undefined) return expandedComments[commentId]

    // Default to expanded if 3 or fewer replies
    if ('replies' in comment) return comment.replies.length <= 3

    return true
  }

  const viewerCanSeePinnedMeta = hasRolePermission(props.userRole, Role.MODERATOR)
  const totalTopLevelCount =
    props.totalCount + (props.pinnedComment && !props.pinnedComment.isReply ? 1 : 0)

  const renderComment = (
    comment: AnyComment,
    level = 0,
    options: { context?: 'default' | 'pinned'; keyOverride?: string } = {},
  ): ReactNode => {
    if (!comment) return null

    const isDeleted = !!comment.deletedAt
    const isEditing = editingCommentId === comment.id
    const isReplying = replyingTo === comment.id
    const expanded = isCommentExpanded(comment.id, comment)

    const canEdit = canEditComment(props.userRole, comment.user.id, props.currentUserId)

    const canDelete = canDeleteComment(props.userRole, comment.user.id, props.currentUserId)

    const canBlockAuthor = Boolean(
      props.onBlockUser && props.currentUserId && comment.user.id !== props.currentUserId,
    )

    const isPinned = props.pinnedComment?.comment.id === comment.id
    const showPinControl = props.canPin && (isPinned ? props.onUnpin : props.onPin)

    const hasReplies = 'replies' in comment && comment.replies && comment.replies.length > 0

    const commentDomId =
      options.context === 'pinned' ? `pinned-comment-${comment.id}` : `comment-${comment.id}`

    const handlePinToggle = async () => {
      if (!props.canPin) return

      if (isPinned) {
        if (!props.onUnpin) return
        const confirmed = await confirm({
          title: 'Unpin Comment',
          description: 'This comment is currently pinned. Do you want to unpin it?',
          confirmText: 'Unpin',
        })

        if (!confirmed) return
        try {
          await props.onUnpin()
        } catch (error) {
          toast.error(`Failed to unpin comment: ${getErrorMessage(error)}`)
        }
        return
      }

      if (!props.onPin) return

      const hasDifferentPinned =
        props.pinnedComment && props.pinnedComment.comment.id !== comment.id
      const confirmed = await confirm({
        title: hasDifferentPinned ? 'Replace Pinned Comment' : 'Pin Comment',
        description: hasDifferentPinned
          ? 'A different comment is already pinned. Do you want to unpin it and pin this comment instead?'
          : 'Pin this comment so it appears at the top of the discussion?',
        confirmText: hasDifferentPinned ? 'Replace' : 'Pin',
      })

      if (!confirmed) return

      try {
        await props.onPin({
          commentId: comment.id,
          replaceExisting: Boolean(hasDifferentPinned),
        })
      } catch (error) {
        toast.error(`Failed to pin comment: ${getErrorMessage(error)}`)
      }
    }

    return (
      <motion.div
        key={options.keyOverride ?? comment.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className={cn(options.context !== 'pinned' && 'mb-4', level > 0 && REPLY_INDENT)}
      >
        {isEditing ? (
          props.renderForm({
            editingComment: comment,
            onSuccess: () => {
              setEditingCommentId(null)
              props.onRefresh()
            },
            onCancel: () => setEditingCommentId(null),
          })
        ) : (
          <div
            id={commentDomId}
            className={`bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm transition-shadow hover:shadow-md ${
              isPinned ? 'ring-2 ring-amber-200 dark:ring-amber-400/50' : ''
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Link
                  href={`/users/${comment.user?.id ?? ''}`}
                  aria-hidden="true"
                  tabIndex={-1}
                  className="shrink-0"
                >
                  <div className="w-8 h-8 rounded-full bg-indigo-300 dark:bg-indigo-700 flex items-center justify-center text-lg font-bold text-white">
                    {comment.user?.name?.[0] ?? '?'}
                  </div>
                </Link>
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/users/${comment.user?.id ?? ''}`}
                      className="font-semibold text-gray-700 dark:text-gray-200 hover:underline"
                    >
                      {comment.user?.name ?? 'Anonymous'}
                    </Link>

                    {props.entityOwnerId && comment.user?.id === props.entityOwnerId && (
                      <span className="px-1.5 py-0.5 text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 rounded">
                        OP
                      </span>
                    )}

                    {comment.user?.role && <RoleBadge role={comment.user.role} size="sm" />}

                    {isPinned && (
                      <span className="px-1.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200 rounded">
                        Pinned
                      </span>
                    )}
                  </div>

                  <span className="text-xs text-gray-400">
                    <LocalizedDate date={comment.createdAt} format="timeAgo" />
                  </span>
                  {comment.isEdited && (
                    <span className="text-xs text-gray-400 italic ml-1">(edited)</span>
                  )}
                </div>
              </div>

              {!isDeleted && (
                <div className="flex gap-2">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setEditingCommentId(comment.id)}
                      className="text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400"
                      aria-label="Edit comment"
                      title="Edit comment"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(comment.id)}
                      className="text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
                      aria-label="Delete comment"
                      title="Delete comment"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  {canBlockAuthor && (
                    <button
                      type="button"
                      onClick={() => props.onBlockUser?.(comment.user)}
                      className="text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
                      aria-label={`Block ${comment.user.name ?? 'this user'}`}
                      title="Block user"
                    >
                      <Ban className="h-4 w-4" />
                    </button>
                  )}
                  {showPinControl && (
                    <button
                      type="button"
                      onClick={handlePinToggle}
                      className={`text-gray-500 hover:text-amber-600 dark:text-gray-400 dark:hover:text-amber-300 ${
                        isPinned ? 'text-amber-600 dark:text-amber-200' : ''
                      }`}
                      aria-label={isPinned ? 'Unpin comment' : 'Pin comment'}
                    >
                      {isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mb-3">
              {isDeleted ? (
                <em className="text-gray-500 dark:text-gray-400">This comment has been deleted.</em>
              ) : (
                <TranslatableMarkdown
                  content={comment.content}
                  className="text-gray-700 dark:text-gray-300"
                  preserveWhitespace={false}
                />
              )}
            </div>

            {(!isDeleted || hasReplies) && (
              <div className="flex items-center justify-between text-sm">
                {!isDeleted && (
                  <CommentVotes
                    score={comment.score ?? 0}
                    userVote={comment.userVote ?? null}
                    isSignedIn={Boolean(user)}
                    onVote={(isUpvote) => props.onVote(comment.id, isUpvote)}
                  />
                )}

                <div className="ml-auto flex items-center space-x-2">
                  {user && !isDeleted && (
                    <button
                      type="button"
                      onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                      className="text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center"
                    >
                      <MessageCircle className="h-4 w-4 mr-1" />
                      <span>Reply</span>
                    </button>
                  )}

                  {hasReplies && (
                    <button
                      type="button"
                      onClick={() => toggleCommentExpanded(comment.id)}
                      className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 flex items-center ml-2"
                    >
                      {expanded ? (
                        <ChevronDown className="h-4 w-4 mr-1" />
                      ) : (
                        <ChevronRight className="h-4 w-4 mr-1" />
                      )}
                      <span>
                        {expanded ? 'Hide' : 'Show'} {comment.replies.length}{' '}
                        {comment.replies.length === 1 ? 'reply' : 'replies'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <AnimatePresence>
          {isReplying && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-2 ml-8"
            >
              {props.renderForm({
                parentId: comment.id,
                onSuccess: () => {
                  setReplyingTo(null)
                  props.onRefresh()
                },
                onCancel: () => setReplyingTo(null),
              })}
            </motion.div>
          )}
        </AnimatePresence>

        {hasReplies && (
          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-2"
              >
                {comment.replies.map((reply) => renderComment(reply, level + 1))}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </motion.div>
    )
  }

  if (props.isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-gray-200 dark:bg-gray-700 rounded-lg h-24 animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
          Comments ({totalTopLevelCount})
        </h3>

        {totalTopLevelCount > 0 && (
          <Select
            label="Sort comments"
            hideLabel
            size="sm"
            options={props.sortOptions}
            value={props.sortBy}
            onChange={props.onSortChange}
            className="w-40"
          />
        )}
      </div>

      {props.renderForm({ onSuccess: props.onRefresh })}

      {props.pinnedComment && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-200 uppercase tracking-wide">
            <Pin className="h-4 w-4" />
            {props.pinnedComment.isReply ? 'Pinned Reply' : 'Pinned Comment'}
          </div>
          {viewerCanSeePinnedMeta &&
            (props.pinnedComment.pinnedBy || props.pinnedComment.pinnedAt) && (
              <div className="text-xs text-amber-700 dark:text-amber-200">
                {props.pinnedComment.pinnedBy && (
                  <span>
                    Pinned by{' '}
                    <Link
                      href={`/users/${props.pinnedComment.pinnedBy.id}`}
                      className="hover:underline"
                    >
                      {props.pinnedComment.pinnedBy.name ?? 'Unknown'}
                    </Link>
                  </span>
                )}
                {props.pinnedComment.pinnedBy && props.pinnedComment.pinnedAt && <span> • </span>}
                {props.pinnedComment.pinnedAt && (
                  <LocalizedDate date={props.pinnedComment.pinnedAt} format="timeAgo" />
                )}
              </div>
            )}
          <div>
            {renderComment(props.pinnedComment.comment, 0, {
              context: 'pinned',
              keyOverride: `pinned-${props.pinnedComment.comment.id}`,
            })}
          </div>
        </div>
      )}

      <div className="space-y-4">
        {props.comments.length > 0 ? (
          props.comments.map((comment) => renderComment(comment))
        ) : !props.pinnedComment ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <MessageCircle size={48} className="mx-auto mb-4 opacity-50" />
            <p>No comments yet. Be the first to share your thoughts!</p>
          </div>
        ) : null}
      </div>

      {props.hasMore && props.onLoadMore && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={props.onLoadMore}
            isLoading={props.isLoadingMore}
            disabled={props.isLoadingMore}
          >
            Show more comments
          </Button>
        </div>
      )}
    </div>
  )
}
