import { type ReactNode } from 'react'
import { type Role } from '@orm'

export interface CommentUser {
  id: string
  name: string | null
  profileImage: string | null
  role?: Role
}

interface CommentReply {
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

export interface CommentWithReplies extends CommentReply {
  replies: CommentReply[]
  replyCount?: number
}

export type AnyComment = CommentReply | CommentWithReplies

export interface PinnedCommentData {
  comment: AnyComment
  isReply: boolean
  parentId: string | null
  pinnedBy?: CommentUser | null
  pinnedAt?: Date | null
}

interface CommentFormSlot {
  parentId?: string
  editingComment?: AnyComment
  onSuccess: () => void
  onCancel?: () => void
}

/** What every comment of a thread needs to know about the viewer and the page around it. */
export interface CommentContext {
  viewerId?: string
  viewerRole?: Role
  ownerId?: string
  pinnedCommentId?: string
  /** The comment that the address names. */
  linkedCommentId?: string
  /** The comment the viewer has just posted. */
  postedCommentId?: string
  /** Set when the viewer may pin comments. */
  pinning?: {
    pin: (params: { commentId: string; replaceExisting: boolean }) => Promise<unknown>
    unpin: () => Promise<unknown>
  }
  onRefresh: () => void
  onVote: (commentId: string, isUpvote: boolean) => Promise<unknown>
  onDelete: (commentId: string) => Promise<unknown>
  onBlockUser: (user: CommentUser) => void
  renderForm: (form: CommentFormSlot) => ReactNode
}
