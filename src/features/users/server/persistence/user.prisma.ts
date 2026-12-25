import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { activeBanWhere } from '@/server/persistence/user-bans.prisma'
import { Prisma } from '@orm'
import { type ProfileCountsWhere } from './user-query.prisma'

export const USER_CONTRIBUTOR_SELECT = {
  id: true,
  name: true,
  profileImage: true,
  role: true,
  trustScore: true,
  bio: true,
  createdAt: true,
} satisfies Prisma.UserSelect

export const USER_OWN_PROFILE_SELECT = {
  id: true,
  name: true,
  email: true,
  bio: true,
  profileImage: true,
  role: true,
  trustScore: true,
  createdAt: true,
} satisfies Prisma.UserSelect

export const USER_PROFILE_IDENTITY_SELECT = {
  id: true,
  name: true,
  bio: true,
  profileImage: true,
  role: true,
  trustScore: true,
  createdAt: true,
} satisfies Prisma.UserSelect

const USER_PROFILE_CARD_SELECT = {
  id: true,
  name: true,
  profileImage: true,
  role: true,
  trustScore: true,
  createdAt: true,
  userBadges: {
    where: { badge: { isActive: true } },
    select: {
      id: true,
      assignedAt: true,
      color: true,
      badge: {
        select: { id: true, name: true, description: true, color: true, icon: true },
      },
    },
    orderBy: { assignedAt: Prisma.SortOrder.desc },
  },
} satisfies Prisma.UserSelect

function profileReportCounts(counts: ProfileCountsWhere) {
  return {
    listings: { where: counts.listings },
    pcListings: { where: counts.pcListings },
    submittedGames: { where: counts.submittedGames },
    followers: true,
    following: true,
  } satisfies Prisma.UserCountOutputTypeSelect
}

export function limitedProfileSelect(counts: ProfileCountsWhere) {
  return {
    ...USER_PROFILE_CARD_SELECT,
    _count: { select: profileReportCounts(counts) },
  } satisfies Prisma.UserSelect
}

export function publicProfileSelect(counts: ProfileCountsWhere) {
  return {
    ...USER_PROFILE_CARD_SELECT,
    bio: true,
    _count: {
      select: {
        ...profileReportCounts(counts),
        votes: { where: counts.votes },
        pcListingVotes: { where: counts.pcVotes },
      },
    },
  } satisfies Prisma.UserSelect
}

export const USER_PROFILE_REPORT_SELECT = {
  id: true,
  createdAt: true,
  status: true,
  successRate: true,
  voteCount: true,
  device: { select: { brand: { select: { id: true, name: true } }, modelName: true } },
  game: {
    select: { title: true, system: { select: { id: true, name: true, key: true } } },
  },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true, description: true } },
} satisfies Prisma.ListingSelect

const PROFILE_VOTED_REPORT_FIELDS = {
  id: true,
  game: {
    select: { title: true, system: { select: { id: true, name: true, key: true } } },
  },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true, description: true } },
} as const

export const USER_PROFILE_HANDHELD_VOTE_SELECT = {
  id: true,
  value: true,
  createdAt: true,
  listing: {
    select: {
      ...PROFILE_VOTED_REPORT_FIELDS,
      device: {
        select: { brand: { select: { id: true, name: true } }, modelName: true },
      },
    },
  },
} satisfies Prisma.VoteSelect

export const USER_PROFILE_PC_VOTE_SELECT = {
  id: true,
  value: true,
  createdAt: true,
  pcListing: {
    select: {
      ...PROFILE_VOTED_REPORT_FIELDS,
      cpu: { select: { modelName: true, brand: { select: { name: true } } } },
      gpu: { select: { modelName: true, brand: { select: { name: true } } } },
    },
  },
} satisfies Prisma.PcListingVoteSelect

export const USER_PROFILE_PC_REPORT_SELECT = {
  id: true,
  createdAt: true,
  status: true,
  successRate: true,
  memorySize: true,
  os: true,
  osVersion: true,
  voteCount: true,
  cpu: { select: { modelName: true, brand: { select: { name: true } } } },
  gpu: { select: { modelName: true, brand: { select: { name: true } } } },
  game: {
    select: { title: true, system: { select: { id: true, name: true, key: true } } },
  },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true, description: true } },
} satisfies Prisma.PcListingSelect

export const USER_PROFILE_DEVICE_SELECT = {
  device: {
    select: { id: true, modelName: true, brand: { select: { name: true } } },
  },
} satisfies Prisma.ListingSelect

export const USER_PROFILE_EMULATOR_SELECT = {
  emulator: { select: { name: true } },
} satisfies Prisma.ListingSelect

export const USER_PROFILE_TRUST_ACTION_SELECT = {
  id: true,
  action: true,
  weight: true,
  createdAt: true,
} satisfies Prisma.TrustActionLogSelect

export const USER_UPDATE_SOURCE_SELECT = {
  id: true,
  email: true,
  clerkId: true,
} satisfies Prisma.UserSelect

export const USER_UPDATE_RESULT_SELECT = { name: true, bio: true } satisfies Prisma.UserSelect

export function userAdminListSelect() {
  return {
    id: true,
    name: true,
    email: true,
    profileImage: true,
    role: true,
    trustScore: true,
    createdAt: true,
    userBans: { where: activeBanWhere(), select: { id: true }, take: 1 },
    _count: {
      select: {
        listings: { where: NOT_DELETED },
        pcListings: { where: NOT_DELETED },
        votes: true,
        pcListingVotes: true,
        comments: true,
        pcListingComments: true,
        followers: true,
        following: true,
      },
    },
  } satisfies Prisma.UserSelect
}

export const USER_ROLE_TARGET_SELECT = { id: true, role: true } satisfies Prisma.UserSelect

export const USER_SEARCH_SELECT = {
  id: true,
  name: true,
  email: true,
  profileImage: true,
  role: true,
  trustScore: true,
} satisfies Prisma.UserSelect

export function profileAccessSelect(now: Date) {
  return {
    id: true,
    userBans: {
      where: {
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { id: true },
    },
    settings: {
      select: {
        profilePublic: true,
        showVotingActivity: true,
        allowFollows: true,
        allowFriendRequests: true,
        followersVisible: true,
        followingVisible: true,
      },
    },
  } satisfies Prisma.UserSelect
}

export function mobileProfileSelect(counts: ProfileCountsWhere) {
  return {
    id: true,
    name: true,
    bio: true,
    createdAt: true,
    _count: {
      select: {
        listings: { where: counts.listings },
        votes: { where: counts.votes },
        comments: { where: counts.comments },
      },
    },
  } satisfies Prisma.UserSelect
}
