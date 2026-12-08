import { type Prisma } from '@orm'

const BRANDED_HARDWARE_SELECT = {
  modelName: true,
  brand: { select: { name: true } },
} as const

export const LISTING_SUBJECT_SELECT = {
  id: true,
  authorId: true,
  status: true,
  gameId: true,
  game: { select: { title: true } },
  device: {
    select: {
      id: true,
      ...BRANDED_HARDWARE_SELECT,
      soc: { select: { id: true, name: true, manufacturer: true } },
    },
  },
  emulator: { select: { name: true } },
} satisfies Prisma.ListingSelect

export const PC_LISTING_SUBJECT_SELECT = {
  id: true,
  authorId: true,
  status: true,
  gameId: true,
  game: { select: { title: true } },
  cpu: { select: BRANDED_HARDWARE_SELECT },
  gpu: { select: BRANDED_HARDWARE_SELECT },
  emulator: { select: { name: true } },
} satisfies Prisma.PcListingSelect

export const COMMENT_SUBJECT_SELECT = {
  id: true,
  userId: true,
  listingId: true,
} satisfies Prisma.CommentSelect

export const PC_COMMENT_SUBJECT_SELECT = {
  id: true,
  userId: true,
  pcListingId: true,
} satisfies Prisma.PcListingCommentSelect

export const GAME_SUBJECT_SELECT = {
  id: true,
  title: true,
  submittedBy: true,
} satisfies Prisma.GameSelect

export type ListingSubjectRecord = Prisma.ListingGetPayload<{
  select: typeof LISTING_SUBJECT_SELECT
}>
export type PcListingSubjectRecord = Prisma.PcListingGetPayload<{
  select: typeof PC_LISTING_SUBJECT_SELECT
}>
export type GameSubjectRecord = Prisma.GameGetPayload<{ select: typeof GAME_SUBJECT_SELECT }>
