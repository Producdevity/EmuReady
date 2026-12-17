import { type Prisma } from '@orm/client'

export const HANDHELD_VOTE_TARGET_SELECT = { authorId: true } satisfies Prisma.ListingSelect
export const PC_VOTE_TARGET_SELECT = { authorId: true } satisfies Prisma.PcListingSelect
export const VOTE_VALUE_SELECT = { value: true } satisfies Prisma.VoteSelect
