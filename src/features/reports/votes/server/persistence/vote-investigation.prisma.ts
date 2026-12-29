import { type ListingType } from '@/schemas/common'
import {
  type GetUserVotesInput,
  type GetVotesOnAuthorListingsInput,
} from '@/schemas/voteInvestigation'
import { buildSearchFilter } from '@/server/utils/query-builders'
import { Prisma } from '@orm/client'

const VOTE_FIELDS = { value: true, createdAt: true } satisfies Prisma.VoteSelect
const hardware = { select: { modelName: true, brand: { select: { name: true } } } } as const
const report = {
  id: true,
  game: { select: { title: true, boxartUrl: true, imageUrl: true, bannerUrl: true } },
  emulator: { select: { name: true } },
} satisfies Prisma.ListingSelect
const handheldReport = { ...report, device: hardware } satisfies Prisma.ListingSelect
const pcReport = { ...report, cpu: hardware, gpu: hardware } satisfies Prisma.PcListingSelect
const REPORT_AUTHOR = {
  authorId: true,
  author: { select: { name: true } },
} satisfies Prisma.ListingSelect

const USER_VOTE = { ...VOTE_FIELDS, id: true, nullifiedAt: true } satisfies Prisma.VoteSelect

export const HANDHELD_USER_VOTE_SELECT = {
  ...USER_VOTE,
  listing: { select: { ...handheldReport, ...REPORT_AUTHOR } },
} satisfies Prisma.VoteSelect
export const PC_USER_VOTE_SELECT = {
  ...USER_VOTE,
  pcListing: { select: { ...pcReport, ...REPORT_AUTHOR } },
} satisfies Prisma.PcListingVoteSelect

const AUTHOR_VOTE = {
  ...VOTE_FIELDS,
  id: true,
  userId: true,
  user: { select: { name: true } },
} satisfies Prisma.VoteSelect

export const HANDHELD_AUTHOR_VOTE_SELECT = {
  ...AUTHOR_VOTE,
  listing: { select: handheldReport },
} satisfies Prisma.VoteSelect
export const PC_AUTHOR_VOTE_SELECT = {
  ...AUTHOR_VOTE,
  pcListing: { select: pcReport },
} satisfies Prisma.PcListingVoteSelect

export const HANDHELD_PATTERN_SELECT = {
  ...VOTE_FIELDS,
  listing: { select: REPORT_AUTHOR },
} satisfies Prisma.VoteSelect
export const PC_PATTERN_SELECT = {
  ...VOTE_FIELDS,
  pcListing: { select: REPORT_AUTHOR },
} satisfies Prisma.PcListingVoteSelect

export function userVoteQuery(kind: ListingType, params: GetUserVotesInput) {
  const { userId, voteType, includeNullified, sortField, sortDirection } = params
  const hardwareFields =
    kind === 'handheld' ? ['device.modelName'] : ['cpu.modelName', 'gpu.modelName']
  const relation = kind === 'handheld' ? 'listing' : 'pcListing'
  const where = {
    userId,
    OR: buildSearchFilter(
      params.search,
      ['game.title', ...hardwareFields, 'emulator.name'].map((field) => `${relation}.${field}`),
    ),
    ...(voteType === 'all' ? {} : { value: voteType === 'up' }),
    ...(includeNullified ? {} : { nullifiedAt: null }),
  }
  if (sortField === 'listingTitle') {
    const titleOrder = { game: { title: sortDirection } }
    const orderBy = kind === 'handheld' ? { listing: titleOrder } : { pcListing: titleOrder }
    return { where, orderBy }
  }
  const orderBy = sortField === 'value' ? { value: sortDirection } : { createdAt: sortDirection }
  return { where, orderBy }
}

export function authorVoteQuery({ authorId, voterId }: GetVotesOnAuthorListingsInput) {
  const where = { nullifiedAt: null, ...(voterId ? { userId: voterId } : {}) }
  return {
    handheld: { ...where, listing: { authorId } },
    pc: { ...where, pcListing: { authorId } },
    orderBy: { createdAt: Prisma.SortOrder.desc },
  }
}

export function patternVoteQuery(userId: string) {
  return { where: { userId, nullifiedAt: null }, orderBy: { createdAt: Prisma.SortOrder.asc } }
}
