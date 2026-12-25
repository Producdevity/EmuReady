'use client'

import { useUser } from '@clerk/nextjs'
import Link from 'next/link'
import { useState } from 'react'
import {
  Avatar,
  Badge,
  Button,
  LocalizedDate,
  RoleBadge,
  TranslatableMarkdown,
} from '@/components/ui'
import { cn } from '@/lib/utils'
import { CommentMenu } from './CommentMenu'
import { CommentVotes } from './CommentVotes'
import { type AnyComment, type CommentContext } from './types'

const SHOWN_REPLIES = 3

interface Props {
  comment: AnyComment
  context: CommentContext
  /** The pinned copy at the top, next to the one in the thread. */
  isPinnedCopy?: boolean
  isReply?: boolean
}

export function CommentItem(props: Props) {
  const { comment, context } = props
  const { user } = useUser()
  const replies = 'replies' in comment ? comment.replies : []
  const [isEditing, setIsEditing] = useState(false)
  const [isReplying, setIsReplying] = useState(false)
  const hidesLinkedReply = replies
    .slice(SHOWN_REPLIES)
    .some((reply) => reply.id === context.linkedCommentId)
  const [repliesChoice, setRepliesChoice] = useState<'all' | 'first' | null>(null)
  const areAllRepliesShown = (repliesChoice ?? (hidesLinkedReply ? 'all' : 'first')) === 'all'
  const shownReplies = areAllRepliesShown ? replies : replies.slice(0, SHOWN_REPLIES)
  const hiddenReplyCount = replies.length - shownReplies.length

  const isDeleted = comment.deletedAt !== null
  const isPinned = context.pinnedCommentId === comment.id
  const author = comment.user
  const authorHref = `/users/${author.id}`

  return (
    <article
      className={cn(
        context.postedCommentId === comment.id &&
          'transition-[opacity,translate] duration-220 ease-spring starting:translate-y-2.5 starting:opacity-0',
      )}
    >
      <div
        id={props.isPinnedCopy ? `pinned-comment-${comment.id}` : `comment-${comment.id}`}
        className="flex scroll-mt-24 gap-3.5"
      >
        {isDeleted ? (
          <p className="text-sm text-soft">
            Deleted comment, <LocalizedDate date={comment.createdAt} format="date" />
          </p>
        ) : (
          <>
            <Link href={authorHref} aria-hidden tabIndex={-1} className="shrink-0 self-start">
              <Avatar
                name={author.name}
                src={author.profileImage}
                size={props.isReply ? 'sm' : 'md'}
              />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2">
                <p className="mr-auto flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <Link href={authorHref} className="font-semibold wrap-anywhere hover:text-accent">
                    {author.name ?? 'Anonymous'}
                  </Link>
                  {context.ownerId === author.id && (
                    <Badge size="sm" variant="primary">
                      OP
                    </Badge>
                  )}
                  {author.role && <RoleBadge role={author.role} />}
                  {isPinned && !props.isPinnedCopy && <Badge size="sm">Pinned</Badge>}
                  <span className="text-soft">
                    <LocalizedDate date={comment.createdAt} format="timeAgo" />
                  </span>
                  {comment.isEdited && <span className="text-soft">(edited)</span>}
                </p>
                {!isEditing && (
                  <CommentMenu
                    comment={comment}
                    context={context}
                    onEdit={() => setIsEditing(true)}
                  />
                )}
              </div>

              {isEditing ? (
                <div className="mt-2">
                  {context.renderForm({
                    editingComment: comment,
                    onSuccess: () => {
                      setIsEditing(false)
                      context.onRefresh()
                    },
                    onCancel: () => setIsEditing(false),
                  })}
                </div>
              ) : (
                <>
                  <TranslatableMarkdown content={comment.content} preserveWhitespace={false} />

                  <div className="mt-1 -ml-2 flex flex-wrap items-center gap-x-2">
                    <CommentVotes
                      score={comment.score ?? 0}
                      userVote={comment.userVote ?? null}
                      isSignedIn={Boolean(user)}
                      onVote={(isUpvote) => context.onVote(comment.id, isUpvote)}
                    />
                    {user && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-expanded={isReplying}
                        onClick={() => setIsReplying(!isReplying)}
                      >
                        Reply
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {isReplying && (
        <div className="mt-2 sm:pl-14">
          {context.renderForm({
            parentId: comment.id,
            onSuccess: () => {
              setIsReplying(false)
              setRepliesChoice('all')
              context.onRefresh()
            },
            onCancel: () => setIsReplying(false),
          })}
        </div>
      )}

      {replies.length > 0 && (
        <ul className="mt-3 space-y-4 pl-6 sm:pl-14">
          {shownReplies.map((reply) => (
            <li key={reply.id}>
              <CommentItem comment={reply} context={context} isReply />
            </li>
          ))}
          {replies.length > SHOWN_REPLIES && (
            <li>
              <Button
                variant="link"
                size="sm"
                aria-expanded={areAllRepliesShown}
                onClick={() => setRepliesChoice(areAllRepliesShown ? 'first' : 'all')}
              >
                {areAllRepliesShown
                  ? 'Show fewer replies'
                  : `Show ${hiddenReplyCount} more ${hiddenReplyCount === 1 ? 'reply' : 'replies'}`}
              </Button>
            </li>
          )}
        </ul>
      )}
    </article>
  )
}
