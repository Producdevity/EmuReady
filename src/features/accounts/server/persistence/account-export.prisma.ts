import { type Prisma } from '@orm/client'

export const EXPORT_PROFILE_SELECT = {
  id: true,
  clerkId: true,
  name: true,
  email: true,
  profileImage: true,
  role: true,
  bio: true,
  createdAt: true,
  trustScore: true,
} satisfies Prisma.UserSelect

export const EXPORT_REPORT_OMIT = {
  processedByUserId: true,
  pinnedByUserId: true,
  deletedById: true,
  deletionNote: true,
} satisfies Prisma.ListingOmit & Prisma.PcListingOmit

const GAME_TITLE = { game: { select: { title: true } } } as const

export const EXPORT_HANDHELD_REPORT_INCLUDE = {
  ...GAME_TITLE,
  device: { include: { brand: { select: { name: true } } } },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true } },
} satisfies Prisma.ListingInclude

export const EXPORT_PC_REPORT_INCLUDE = {
  ...GAME_TITLE,
  cpu: { include: { brand: { select: { name: true } } } },
  gpu: { include: { brand: { select: { name: true } } } },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true } },
} satisfies Prisma.PcListingInclude

const COMMENT_FIELDS = {
  id: true,
  content: true,
  parentId: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} as const

export const EXPORT_HANDHELD_COMMENT_SELECT = {
  ...COMMENT_FIELDS,
  listing: { select: { id: true, ...GAME_TITLE } },
} satisfies Prisma.CommentSelect

export const EXPORT_PC_COMMENT_SELECT = {
  ...COMMENT_FIELDS,
  pcListing: { select: { id: true, ...GAME_TITLE } },
} satisfies Prisma.PcListingCommentSelect

export const EXPORT_HANDHELD_VOTE_SELECT = {
  id: true,
  value: true,
  createdAt: true,
  listing: { select: { id: true, ...GAME_TITLE } },
} satisfies Prisma.VoteSelect

export const EXPORT_PC_VOTE_SELECT = {
  id: true,
  value: true,
  createdAt: true,
  pcListing: { select: { id: true, ...GAME_TITLE } },
} satisfies Prisma.PcListingVoteSelect

const COMMENT_VOTE_FIELDS = {
  id: true,
  value: true,
  createdAt: true,
  comment: { select: { id: true, content: true } },
} as const

export const EXPORT_HANDHELD_COMMENT_VOTE_SELECT =
  COMMENT_VOTE_FIELDS satisfies Prisma.CommentVoteSelect
export const EXPORT_PC_COMMENT_VOTE_SELECT =
  COMMENT_VOTE_FIELDS satisfies Prisma.PcListingCommentVoteSelect

export const EXPORT_USER_FLAG_SELECT = {
  id: true,
  userId: true,
  reason: true,
  description: true,
  status: true,
  createdAt: true,
} satisfies Prisma.UserFlagSelect
