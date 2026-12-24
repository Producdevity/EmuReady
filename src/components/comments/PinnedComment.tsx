import { Pin } from 'lucide-react'
import Link from 'next/link'
import { LocalizedDate } from '@/components/ui'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { CommentItem } from './CommentItem'
import { type CommentContext, type PinnedCommentData } from './types'

interface Props {
  pinned: PinnedCommentData
  context: CommentContext
}

export function PinnedComment(props: Props) {
  const { comment, isReply, pinnedBy, pinnedAt } = props.pinned
  const isMetaShown = roleIncludesRole(props.context.viewerRole, Role.MODERATOR)

  return (
    <div className="mb-4 rounded-card bg-card-face p-5 shadow-raised">
      <p className="mb-3 flex flex-wrap items-center gap-x-2 text-sm text-soft">
        <Pin aria-hidden className="size-4" />
        <span className="font-semibold">{isReply ? 'Pinned reply' : 'Pinned comment'}</span>
        {isMetaShown && pinnedBy && (
          <span>
            by{' '}
            <Link href={`/users/${pinnedBy.id}`} className="hover:text-accent">
              {pinnedBy.name ?? 'Unknown'}
            </Link>
          </span>
        )}
        {isMetaShown && pinnedAt && <LocalizedDate date={pinnedAt} format="timeAgo" />}
      </p>
      <CommentItem comment={comment} context={props.context} isPinnedCopy />
    </div>
  )
}
