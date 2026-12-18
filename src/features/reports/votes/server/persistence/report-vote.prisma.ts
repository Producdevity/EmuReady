import { type Prisma } from '@orm/client'

export const HANDHELD_VOTE_TARGET_SELECT = {
  authorId: true,
  status: true,
  emulatorId: true,
} satisfies Prisma.ListingSelect
export const PC_VOTE_TARGET_SELECT = {
  authorId: true,
  status: true,
  emulatorId: true,
} satisfies Prisma.PcListingSelect
export const VOTE_STATE_SELECT = { value: true, nullifiedAt: true } satisfies Prisma.VoteSelect
