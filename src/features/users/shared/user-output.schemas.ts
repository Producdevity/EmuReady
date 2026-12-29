import * as z from 'zod'
import { MutationSuccessSchema } from '@/schemas/common'
import { PaginationResultSchema } from '@/schemas/pagination'
import { ApprovalStatus, PcOs, Role, TailwindColor, TrustAction } from '@orm'

const userIdentity = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  profileImage: z.string().nullable(),
  role: z.enum(Role),
  trustScore: z.number(),
})
const profileIdentity = userIdentity.extend({ createdAt: z.date(), bio: z.string().nullable() })
const pagination = PaginationResultSchema
const device = z.object({
  modelName: z.string(),
  brand: z.object({ id: z.uuid(), name: z.string() }),
})
const game = z.object({
  title: z.string(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  system: z.object({ id: z.uuid(), name: z.string(), key: z.string().nullable() }),
})
const emulator = z.object({ name: z.string() })
const performance = z.object({
  label: z.string(),
  rank: z.number(),
  description: z.string().nullable(),
})
const report = z.object({
  id: z.uuid(),
  createdAt: z.date(),
  status: z.enum(ApprovalStatus),
  successRate: z.number(),
  voteCount: z.number(),
  upvoteCount: z.number(),
  game,
  emulator,
  performance,
})
const hardware = z.object({ modelName: z.string(), brand: z.object({ name: z.string() }) })
const handheldReport = report.extend({ device })
const pcReport = report.extend({
  cpu: hardware,
  gpu: hardware.nullable(),
  memorySize: z.number(),
  os: z.enum(PcOs),
  osVersion: z.string(),
})
const votedReport = z.object({ id: z.uuid(), game, emulator, performance })
const badge = z.object({
  id: z.uuid(),
  assignedAt: z.date(),
  color: z.enum(TailwindColor),
  badge: z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.string().nullable(),
    color: z.string(),
    icon: z.string().nullable(),
  }),
})
const contribution = z.object({
  listings: z.number(),
  pcListings: z.number(),
  games: z.number(),
  total: z.number(),
  lastContributionAt: z.date().nullable(),
})
const contributor = userIdentity.extend({
  rank: z.number(),
  bio: z.string().nullable(),
  joinedAt: z.date(),
  contributions: contribution,
  lifetime: contribution,
})

export const UserSessionOutputSchema = z
  .object({
    id: z.uuid(),
    name: z.string().nullable(),
    email: z.string().nullable(),
    role: z.enum(Role),
    permissions: z.array(z.string()),
  })
  .nullable()

export const OwnUserProfileOutputSchema = profileIdentity.extend({
  email: z.string(),
  contributionCount: z.number(),
})

export const MobileOwnProfileOutputSchema = profileIdentity
  .extend({
    email: z.string(),
    /** Approved Handheld and PC Reports. */
    reportCount: z.number(),
    /** Votes on those reports, without voided votes. */
    receivedVoteCount: z.number(),
    // TODO(EMU-178): drop votesReceived and _count once installed app builds read the named totals.
    votesReceived: z.number(),
    _count: z.object({
      listings: z.number(),
      pcListings: z.number(),
      submittedGames: z.number(),
      votes: z.number(),
      comments: z.number(),
    }),
  })
  .nullable()

export const UpdateUserOutputSchema = MutationSuccessSchema.extend({
  profile: OwnUserProfileOutputSchema.pick({ name: true, bio: true }),
})

export const UserPrivacySettingsSchema = z.object({
  profilePublic: z.boolean(),
  showVotingActivity: z.boolean(),
  allowFollows: z.boolean(),
  allowFriendRequests: z.boolean(),
  followersVisible: z.boolean(),
  followingVisible: z.boolean(),
})

export const PublicUserProfileOutputSchema = profileIdentity
  .extend(UserPrivacySettingsSchema.shape)
  .extend({
    limitedProfile: z.literal(true).optional(),
    blockedByViewer: z.literal(true).optional(),
    userBadges: z.array(badge),
    /** False for viewers who may not see bans. */
    isBanned: z.boolean(),
    _count: z.object({
      listings: z.number(),
      pcListings: z.number(),
      submittedGames: z.number(),
      votes: z.number(),
      followers: z.number().nullable(),
      following: z.number().nullable(),
    }),
    listings: z.object({ items: z.array(handheldReport), pagination }),
    pcListings: z.object({ items: z.array(pcReport), pagination }),
    votes: z.object({
      items: z.array(
        z.object({
          id: z.uuid(),
          value: z.boolean(),
          createdAt: z.date(),
          report: z.discriminatedUnion('reportType', [
            votedReport.extend({ reportType: z.literal('handheld'), device }),
            votedReport.extend({
              reportType: z.literal('pc'),
              cpu: hardware,
              gpu: hardware.nullable(),
            }),
          ]),
        }),
      ),
      pagination,
    }),
    trustActionLogs: z.object({
      items: z.array(
        z.object({
          id: z.uuid(),
          action: z.enum(TrustAction),
          weight: z.number(),
          createdAt: z.date(),
        }),
      ),
      pagination,
    }),
    filterOptions: z.object({
      /** With the number of Handheld Reports, the most used first. */
      devices: z.array(z.object({ id: z.uuid(), label: z.string(), count: z.number().int() })),
      emulators: z.array(z.string()),
      /** By the name of the emulator. */
      emulatorLogos: z.record(z.string(), z.string().nullable()),
      systems: z.array(z.object({ id: z.uuid(), name: z.string() })),
      pcEmulators: z.array(z.string()),
    }),
    /** Handheld Reports per rating, best first, for one device when that filter is set. */
    ratings: z.array(
      z.object({ rank: z.number().int(), label: z.string(), count: z.number().int() }),
    ),
    contributionSummary: contribution.nullable(),
    voteSummary: z
      .object({ total: z.number(), upvotes: z.number(), downvotes: z.number() })
      .nullable(),
  })

// TODO(EMU-178): drop once installed app builds read voteCount.
const appVoteCount = { _count: z.object({ votes: z.number() }) }

export const UserReportsProfileOutputSchema = PublicUserProfileOutputSchema.pick({
  id: true,
  name: true,
  profileImage: true,
  role: true,
  trustScore: true,
  createdAt: true,
  bio: true,
}).extend({
  listings: z.object({ items: z.array(handheldReport.extend(appVoteCount)), pagination }),
  pcListings: z.object({ items: z.array(pcReport.extend(appVoteCount)), pagination }),
  trustLevel: z.string(),
  limitedProfile: z.boolean(),
  blockedByViewer: z.boolean(),
})

export const TopContributorsOutputSchema = z.object({
  allTime: z.array(contributor),
  thisMonth: z.array(contributor),
  thisWeek: z.array(contributor),
})

export const AdminUsersOutputSchema = z.object({
  users: z.array(
    userIdentity.extend({
      email: z.string(),
      createdAt: z.date(),
      isBanned: z.boolean(),
      _count: z.object({
        listings: z.number(),
        votes: z.number(),
        comments: z.number(),
        followers: z.number().nullable(),
        following: z.number().nullable(),
      }),
    }),
  ),
  pagination,
})

export const UserStatisticsOutputSchema = z.object({
  total: z.number(),
  byRole: z.object({
    user: z.number(),
    author: z.number(),
    developer: z.number(),
    moderator: z.number(),
    admin: z.number(),
    superAdmin: z.number(),
  }),
  bannedUsers: z.number(),
})

export const SearchUsersOutputSchema = z.array(userIdentity.extend({ email: z.string() }))
export const VerifiedDeveloperOutputSchema = z.boolean()

export const UserSocialOverviewOutputSchema = z.object({
  counts: z.object({
    followers: z.number().nullable(),
    following: z.number().nullable(),
    friends: z.number(),
    blocking: z.number(),
    blockedBy: z.number(),
    pendingFriendRequestsSent: z.number(),
    pendingFriendRequestsReceived: z.number(),
  }),
  rateIndicators: z.object({
    followsSentLast24h: z.number(),
    followsSentLast7d: z.number(),
    followsReceivedLast24h: z.number(),
    followsReceivedLast7d: z.number(),
    friendRequestsSentLast24h: z.number(),
    friendRequestsSentLast7d: z.number(),
  }),
})

export const UserSocialListOutputSchema = z.object({
  items: z.array(z.object({ id: z.uuid(), user: userIdentity, date: z.date() })),
  pagination,
})
