import { type Prisma } from '@orm/client'

const REPORT_SELECT = { id: true, authorId: true } satisfies Prisma.ListingSelect

export const VOTER_ROLE_SELECT = { role: true } satisfies Prisma.UserSelect

export const HANDHELD_VOTE_SELECT = {
  id: true,
  value: true,
  listing: { select: REPORT_SELECT },
} satisfies Prisma.VoteSelect

export const PC_VOTE_SELECT = {
  id: true,
  value: true,
  pcListing: { select: REPORT_SELECT },
} satisfies Prisma.PcListingVoteSelect

export const COMMENT_VOTE_SELECT = {
  id: true,
  value: true,
  commentId: true,
  comment: { select: { userId: true } },
} satisfies Prisma.CommentVoteSelect

export type VoteRecord =
  | Prisma.VoteGetPayload<{ select: typeof HANDHELD_VOTE_SELECT }>
  | Prisma.PcListingVoteGetPayload<{ select: typeof PC_VOTE_SELECT }>
  | Prisma.CommentVoteGetPayload<{ select: typeof COMMENT_VOTE_SELECT }>

export function votesForNullification(userId: string, restore: boolean) {
  return { userId, nullifiedAt: restore ? { not: null } : null }
}
