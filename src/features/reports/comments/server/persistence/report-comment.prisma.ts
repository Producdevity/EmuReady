import { type Prisma } from '@orm/client'

export const COMMENT_AUTHOR_SELECT = {
  id: true,
  name: true,
  profileImage: true,
  role: true,
} satisfies Prisma.UserSelect

const REPORT_COMMENT_CONTEXT_FIELDS = {
  id: true,
  status: true,
  authorId: true,
  emulatorId: true,
  pinnedCommentId: true,
  pinnedAt: true,
  pinnedByUser: { select: COMMENT_AUTHOR_SELECT },
} as const

export const HANDHELD_COMMENT_CONTEXT_SELECT =
  REPORT_COMMENT_CONTEXT_FIELDS satisfies Prisma.ListingSelect
export const PC_COMMENT_CONTEXT_SELECT =
  REPORT_COMMENT_CONTEXT_FIELDS satisfies Prisma.PcListingSelect

export const HANDHELD_COMMENT_INCLUDE = {
  user: { select: COMMENT_AUTHOR_SELECT },
} satisfies Prisma.CommentInclude
export const PC_COMMENT_INCLUDE = {
  user: { select: COMMENT_AUTHOR_SELECT },
} satisfies Prisma.PcListingCommentInclude

export const PIN_RESULT_SELECT = { id: true, pinnedCommentId: true, pinnedAt: true } as const

export type ReportCommentContext = Prisma.ListingGetPayload<{
  select: typeof HANDHELD_COMMENT_CONTEXT_SELECT
}>
export type HandheldComment = Prisma.CommentGetPayload<{ include: typeof HANDHELD_COMMENT_INCLUDE }>
export type PcComment = Prisma.PcListingCommentGetPayload<{ include: typeof PC_COMMENT_INCLUDE }>

export const COMMENT_VOTE_STATE_SELECT = {
  value: true,
  nullifiedAt: true,
} satisfies Prisma.CommentVoteSelect
export const PC_COMMENT_VOTE_STATE_SELECT = {
  value: true,
  nullifiedAt: true,
} satisfies Prisma.PcListingCommentVoteSelect
