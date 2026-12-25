'use client'

import { useEffect, useEffectEvent } from 'react'
import { Button, Section, Select, type SelectChoice, Skeleton } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { CommentItem } from './CommentItem'
import { PinnedComment } from './PinnedComment'
import { type CommentContext, type CommentWithReplies, type PinnedCommentData } from './types'
import { useLinkedCommentId } from './useLinkedCommentId'

/** How many comments are loaded at most to find the one that the address names. */
const LINKED_SEARCH_LIMIT = 200

interface Props<TSort extends string> extends Omit<
  CommentContext,
  'pinnedCommentId' | 'linkedCommentId'
> {
  sortOptions: readonly SelectChoice<TSort>[]
  sortBy: TSort
  onSortChange: (sortBy: TSort) => void
  comments: CommentWithReplies[]
  pinnedComment: PinnedCommentData | null
  /** Top-level comments across all pages, not counting a pinned one. */
  totalCount: number
  isLoading: boolean
  hasMore: boolean
  isLoadingMore: boolean
  hasMoreFailed: boolean
  onLoadMore: () => void
}

export function CommentThread<TSort extends string>(props: Props<TSort>) {
  const { comments, pinnedComment } = props
  const linkedCommentId = useLinkedCommentId()
  const context: CommentContext = {
    ...props,
    pinnedCommentId: pinnedComment?.comment.id,
    linkedCommentId,
  }
  const isLinkedLoaded =
    linkedCommentId !== undefined &&
    [pinnedComment?.comment, ...comments, ...comments.flatMap(({ replies }) => replies)].some(
      (comment) => comment?.id === linkedCommentId,
    )

  const canFindLinked =
    linkedCommentId !== undefined &&
    !isLinkedLoaded &&
    props.hasMore &&
    !props.hasMoreFailed &&
    comments.length < LINKED_SEARCH_LIMIT
  const loadMore = useEffectEvent(props.onLoadMore)
  useEffect(() => {
    if (canFindLinked && !props.isLoadingMore) loadMore()
  }, [canFindLinked, props.isLoadingMore])

  useEffect(() => {
    if (!isLinkedLoaded) return
    const comment =
      document.getElementById(`comment-${linkedCommentId}`) ??
      document.getElementById(`pinned-comment-${linkedCommentId}`)
    comment?.scrollIntoView()
  }, [isLinkedLoaded, linkedCommentId])

  const count = props.totalCount + (pinnedComment && !pinnedComment.isReply ? 1 : 0)

  if (props.isLoading) {
    return (
      <Section title="Comments">
        <Skeleton className="h-48 rounded-card" />
      </Section>
    )
  }

  return (
    <Section
      title={count > 0 ? formatCountLabel('comment', count) : 'Comments'}
      actions={
        count > 1 && (
          <Select
            label="Sort comments"
            hideLabel
            size="sm"
            options={props.sortOptions}
            value={props.sortBy}
            onChange={props.onSortChange}
            className="w-36 print:hidden"
          />
        )
      }
    >
      <div className="mb-4 print:hidden">{props.renderForm({ onSuccess: props.onRefresh })}</div>

      {comments.length > 0 || pinnedComment ? (
        <ul className="inset-lines rounded-card bg-card-face shadow-raised">
          {pinnedComment && (
            <li className="px-4 py-4.5 desk:px-5">
              <PinnedComment pinned={pinnedComment} context={context} />
            </li>
          )}
          {comments.map((comment) => (
            <li key={comment.id} className="px-4 py-4.5 desk:px-5">
              <CommentItem comment={comment} context={context} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-soft">No comments.</p>
      )}

      {props.hasMore && (
        <div className="mt-4 flex flex-col items-center gap-2">
          {props.hasMoreFailed && (
            <p role="alert" className="text-soft">
              More comments could not be loaded.
            </p>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={props.onLoadMore}
            isLoading={props.isLoadingMore}
          >
            Show more comments
          </Button>
        </div>
      )}
    </Section>
  )
}
