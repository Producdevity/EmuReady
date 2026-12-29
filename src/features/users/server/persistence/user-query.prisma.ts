import * as z from 'zod'
import { type ProfileAccessResult } from '@/features/users/server/profile-access.service'
import {
  type GetUserByIdSchema,
  type GetAllUsersSchema,
  type SearchUsersSchema,
} from '@/features/users/shared/user.schemas'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { activeBanWhere } from '@/server/persistence/user-bans.prisma'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { buildOrderBy } from '@/server/utils/pagination'
import { buildSearchFilter, escapeLikePattern } from '@/server/utils/query-builders'
import { andWhere, hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { ROLE_HIERARCHY } from '@/utils/permission-system'
import { ApprovalStatus, Prisma } from '@orm'

export type ProfileVisibility = Extract<ProfileAccessResult, { accessible: true }>

export type ProfileActivityFilters = Pick<
  z.output<typeof GetUserByIdSchema>,
  | 'userId'
  | 'listingsSearch'
  | 'listingsDevice'
  | 'listingsEmulator'
  | 'listingsSystem'
  | 'listingsRating'
  | 'pcListingsSearch'
  | 'pcListingsEmulator'
  | 'votesSearch'
>

export type ActivityVisibility = Pick<
  ProfileVisibility,
  'canViewBannedUsers' | 'isOwner' | 'showNsfw' | 'hiddenUserIds'
>

export const PUBLIC_ACTIVITY_VISIBILITY: ActivityVisibility = {
  canViewBannedUsers: false,
  isOwner: false,
  showNsfw: false,
  hiddenUserIds: [],
}

function visibleStatus(visibility: ActivityVisibility) {
  if (visibility.canViewBannedUsers) return undefined
  return visibility.isOwner
    ? { in: [ApprovalStatus.APPROVED, ApprovalStatus.PENDING] }
    : ApprovalStatus.APPROVED
}

function votedReportWhere(visibility: ActivityVisibility) {
  return {
    ...NOT_DELETED,
    ...(visibility.canViewBannedUsers ? {} : { NOT: { status: ApprovalStatus.REJECTED } }),
    game: adultGamesWhere(visibility.showNsfw),
  }
}

export function profileActivityWhere(
  input: ProfileActivityFilters,
  visibility: ActivityVisibility,
) {
  function reports(emulator: string | undefined) {
    return {
      authorId: input.userId,
      ...NOT_DELETED,
      status: visibleStatus(visibility),
      game: adultGamesWhere(visibility.showNsfw),
      ...(emulator && { emulator: { name: emulator } }),
    }
  }
  const listings: Prisma.ListingWhereInput = {
    ...reports(input.listingsEmulator),
    ...(input.listingsSystem && {
      game: { ...adultGamesWhere(visibility.showNsfw), systemId: input.listingsSystem },
    }),
    ...(input.listingsRating === undefined ? {} : { performance: { rank: input.listingsRating } }),
    deviceId: input.listingsDevice || undefined,
    OR: buildSearchFilter(input.listingsSearch, [
      'game.title',
      'device.modelName',
      'emulator.name',
    ]),
  }
  const pcListings: Prisma.PcListingWhereInput = {
    ...reports(input.pcListingsEmulator),
    OR: buildSearchFilter(input.pcListingsSearch, [
      'game.title',
      'emulator.name',
      'cpu.modelName',
      'gpu.modelName',
    ]),
  }
  const votedReport = votedReportWhere(visibility)
  const countedVotes = visibility.canViewBannedUsers ? {} : { nullifiedAt: null }
  const votes: Prisma.VoteWhereInput = {
    userId: input.userId,
    ...countedVotes,
    listing: andWhere<Prisma.ListingWhereInput>(
      votedReport,
      hiddenAuthorsWhere(visibility.hiddenUserIds),
    ),
    OR: buildSearchFilter(input.votesSearch, [
      'listing.game.title',
      'listing.device.modelName',
      'listing.emulator.name',
    ]),
  }
  const pcVotes: Prisma.PcListingVoteWhereInput = {
    userId: input.userId,
    ...countedVotes,
    pcListing: andWhere<Prisma.PcListingWhereInput>(
      votedReport,
      hiddenAuthorsWhere(visibility.hiddenUserIds),
    ),
    OR: buildSearchFilter(input.votesSearch, [
      'pcListing.game.title',
      'pcListing.cpu.modelName',
      'pcListing.gpu.modelName',
      'pcListing.emulator.name',
    ]),
  }
  return { listings, pcListings, votes, pcVotes }
}

/** Profile counts, filtered like the profile lists they summarise. */
export function profileCountsWhere(userId: string, visibility: ActivityVisibility) {
  const activity = profileActivityWhere({ userId }, visibility)
  const comments: Prisma.CommentWhereInput = {
    userId,
    deletedAt: null,
    listing: andWhere<Prisma.ListingWhereInput>(
      votedReportWhere(visibility),
      hiddenAuthorsWhere(visibility.hiddenUserIds),
    ),
  }
  const submittedGames: Prisma.GameWhereInput = {
    status: visibleStatus(visibility),
    ...adultGamesWhere(visibility.showNsfw),
  }
  return {
    listings: activity.listings,
    pcListings: activity.pcListings,
    votes: activity.votes,
    pcVotes: activity.pcVotes,
    comments,
    submittedGames,
  }
}

export type ProfileCountsWhere = ReturnType<typeof profileCountsWhere>

export function adminUserQuery(input: z.output<typeof GetAllUsersSchema>) {
  const sortConfig = {
    name: (direction: Prisma.SortOrder) => ({ name: direction }),
    email: (direction: Prisma.SortOrder) => ({ email: direction }),
    role: (direction: Prisma.SortOrder) => ({ role: direction }),
    createdAt: (direction: Prisma.SortOrder) => ({ createdAt: direction }),
    trustScore: (direction: Prisma.SortOrder) => ({ trustScore: direction }),
    followersCount: (direction: Prisma.SortOrder) => ({ followers: { _count: direction } }),
    followingCount: (direction: Prisma.SortOrder) => ({ following: { _count: direction } }),
  }
  const userId = searchedUserId(input.search)
  const activeBan = { some: activeBanWhere() }
  const where: Prisma.UserWhereInput = {
    ...(userId ? { id: userId } : { OR: buildSearchFilter(input.search, ['name', 'email']) }),
    role: input.role,
    ...(input.isBanned === undefined
      ? {}
      : input.isBanned
        ? { userBans: activeBan }
        : { NOT: { userBans: activeBan } }),
  }
  const orderBy = buildOrderBy<Prisma.UserOrderByWithRelationInput>(
    sortConfig,
    input.sortField,
    input.sortDirection,
    { createdAt: Prisma.SortOrder.desc },
  )
  return { where, orderBy }
}

export function searchedUserId(search: string | null | undefined) {
  return z.uuid().safeParse(search?.trim()).data
}

export function adminUserSearchPatterns(search: string | null | undefined): string[] {
  const trimmed = search?.trim()
  if (!trimmed) return []
  const words = trimmed.includes(' ')
    ? trimmed.split(/\s+/).filter((word) => word.length >= 2)
    : [trimmed]
  return words.map((word) => `%${escapeLikePattern(word)}%`)
}

export function userSearchWhere(input: z.output<typeof SearchUsersSchema>): Prisma.UserWhereInput {
  return {
    OR: buildSearchFilter(input.query, ['name', 'email']),
    ...(input.minRole
      ? { role: { in: ROLE_HIERARCHY.slice(ROLE_HIERARCHY.indexOf(input.minRole)) } }
      : {}),
  }
}
