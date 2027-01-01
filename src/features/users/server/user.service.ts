import * as Sentry from '@sentry/nextjs'
import { type z } from 'zod'
import { type UserRepository } from '@/features/users/server/user.repository'
import { DisplayNameSchema } from '@/features/users/shared/display-name'
import {
  type PublicUserProfileOutputSchema,
  type UserReportsProfileOutputSchema,
} from '@/features/users/shared/user-output.schemas'
import {
  type GetUserByIdSchema,
  type GetUserReportsProfileSchema,
  type GetAllUsersSchema,
  type SearchUsersSchema,
  type UpdateUserRoleSchema,
  type UpdateUserSchema,
} from '@/features/users/shared/user.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { getTrustLevel } from '@/lib/trust/config'
import { type MutationSuccess } from '@/schemas/common'
import { type FollowCountsOutputSchema } from '@/schemas/social'
import {
  requireActorPermission,
  requireUserActor,
  type Actor,
  type RoleHolder,
  type UserActor,
} from '@/server/auth/actor'
import { invalidateUser } from '@/server/cache/invalidation'
import { type UserBlockRepository } from '@/server/repositories/user-block.repository'
import { type VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import {
  buildTopContributorsSummary,
  EMPTY_TOP_CONTRIBUTORS_SUMMARY,
  type ContributorTimeframe,
  type RawContributor,
} from '@/server/services/contributors.service'
import { paginatedResponse } from '@/server/utils/pagination'
import { publishRoleToClerk } from '@/server/utils/roleSync'
import { brandedName } from '@/utils/hardware-label'
import { hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { sanitizeBio } from '@/utils/sanitization'
import { Role } from '@orm'
import { type PrismaClient } from '@orm/client'
import {
  canSeeVotingActivity,
  evaluateProfileAccess,
  followAccess,
  loadProfileBlockContext,
  PRIVATE_PROFILE_SETTINGS,
  PROFILE_ACCESS_REASONS,
} from './profile-access.service'

export type UserServiceFactory = (prisma: PrismaClient) => UserService

export class UserService {
  constructor(
    private readonly repository: UserRepository,
    private readonly deleteAccount: (userId: string) => Promise<void>,
    private readonly userBlocks: UserBlockRepository,
    private readonly developers: Pick<VerifiedDeveloperRepository, 'isVerified'>,
    private readonly followCounts: (
      userId: string,
      access: ReturnType<typeof followAccess>,
    ) => Promise<z.output<typeof FollowCountsOutputSchema>>,
  ) {}

  async topContributorsSummary(limit: number) {
    const timeframes: ContributorTimeframe[] = ['all_time', 'this_month', 'this_week']
    let results: RawContributor[][]
    try {
      results = await Promise.all(
        timeframes.map((timeframe) => this.repository.topContributors(timeframe, limit)),
      )
    } catch (error) {
      Sentry.captureException(error, { tags: { endpoint: 'topContributorsSummary' } })
      console.error('Failed to load top contributors summary', error)
      return EMPTY_TOP_CONTRIBUTORS_SUMMARY
    }
    const userIds = [...new Set(results.flatMap((list) => list.map((entry) => entry.userId)))]
    if (userIds.length === 0) return EMPTY_TOP_CONTRIBUTORS_SUMMARY
    const contributions = await this.repository.lifetimeContributions(userIds)
    const users = await this.repository.contributorUsers(userIds)
    return buildTopContributorsSummary(
      results,
      limit,
      new Map(users.map((user) => [user.id, user])),
      new Map(Object.entries(contributions)),
    )
  }

  async getProfile(actor: Actor) {
    const { userId } = requireUserActor(actor)
    const [profile, contributions] = await Promise.all([
      this.repository.ownProfile(userId),
      this.repository.contributionBreakdown(userId),
    ])
    if (!profile) return ResourceError.user.notFound()
    return { ...profile, contributionCount: contributions.total }
  }

  async getUserById(
    actor: Actor,
    input: z.output<typeof GetUserByIdSchema>,
  ): Promise<z.output<typeof PublicUserProfileOutputSchema>> {
    const access = await this.profileAccess(actor, input.userId)
    const viewer = actor.type === 'user' ? { id: actor.userId, role: actor.role } : undefined
    const counts = this.followCounts(input.userId, followAccess(access, viewer))
    if (!access.accessible) {
      const [user, follows] = await Promise.all([
        this.repository.limitedProfile(input.userId),
        counts,
      ])
      if (!user) return ResourceError.user.notFound()
      return {
        ...user,
        ...PRIVATE_PROFILE_SETTINGS,
        _count: {
          ...user._count,
          followers: follows.followersCount,
          following: follows.followingCount,
          votes: 0,
        },
        bio: null,
        listings: paginatedResponse({ items: [], total: 0, page: 1, limit: input.listingsLimit }),
        votes: paginatedResponse({ items: [], total: 0, page: 1, limit: input.votesLimit }),
        pcListings: paginatedResponse({
          items: [],
          total: 0,
          page: 1,
          limit: input.pcListingsLimit,
        }),
        trustActionLogs: paginatedResponse({
          items: [],
          total: 0,
          page: 1,
          limit: input.trustActionsLimit,
        }),
        filterOptions: {
          devices: [],
          emulators: [],
          pcEmulators: [],
          emulatorLogos: {},
          systems: [],
        },
        ratings: [],
        contributionSummary: null,
        voteSummary: null,
        isBanned: false,
        limitedProfile: true,
        ...(access.reason === PROFILE_ACCESS_REASONS.BLOCKED_BY_VIEWER
          ? { blockedByViewer: true }
          : {}),
      }
    }

    const [user, follows] = await Promise.all([
      this.repository.publicProfile(input, access),
      counts,
    ])
    if (!user) return ResourceError.user.notFound()
    const showVotes = canSeeVotingActivity(access)
    const [
      listings,
      pcListings,
      votes,
      trustActionLogs,
      filterOptions,
      contributionSummary,
      voteSummary,
      ratings,
      devices,
    ] = await Promise.all([
      this.repository.profileReports(input, access),
      this.repository.profilePcReports(input, access),
      showVotes
        ? this.repository.profileVotes(input, access)
        : Promise.resolve(
            paginatedResponse({
              items: [],
              total: 0,
              page: input.votesPage,
              limit: input.votesLimit,
            }),
          ),
      this.repository.profileTrustActions(input),
      this.repository.profileFilterOptions(input.userId, access),
      this.repository.contributionBreakdown(input.userId),
      this.repository.receivedReportVoteSummary(input.userId),
      this.repository.profileRatings(
        { userId: input.userId, listingsDevice: input.listingsDevice },
        access,
      ),
      this.repository.profileDevices(input.userId, access),
    ])
    return {
      ...user,
      ...access.privacySettings,
      _count: {
        listings: user._count.listings,
        pcListings: user._count.pcListings,
        submittedGames: user._count.submittedGames,
        votes: showVotes ? user._count.votes + user._count.pcListingVotes : 0,
        followers: follows.followersCount,
        following: follows.followingCount,
      },
      listings,
      pcListings,
      votes,
      trustActionLogs,
      filterOptions: {
        devices: devices.map((device) => ({
          id: device.id,
          label: brandedName(device),
          count: device.count,
        })),
        emulators: filterOptions.emulators.map((emulator) => emulator.name),
        pcEmulators: filterOptions.pcEmulators.map(({ name }) => name),
        emulatorLogos: Object.fromEntries(
          [...filterOptions.emulators, ...filterOptions.pcEmulators].map((emulator) => [
            emulator.name,
            emulator.logo,
          ]),
        ),
        systems: filterOptions.systems,
      },
      ratings,
      contributionSummary,
      voteSummary,
      isBanned: access.canViewBannedUsers && access.isBanned,
    }
  }

  async getReportsProfile(
    actor: Actor,
    input: z.output<typeof GetUserReportsProfileSchema>,
  ): Promise<z.output<typeof UserReportsProfileOutputSchema>> {
    const access = await this.profileAccess(actor, input.userId)
    if (!access.accessible) {
      const user = await this.repository.profileIdentity(input.userId)
      if (!user) return ResourceError.user.notFound()
      return {
        ...user,
        bio: null,
        trustLevel: getTrustLevel(user.trustScore).name,
        listings: paginatedResponse({ items: [], total: 0, page: 1, limit: input.listingsLimit }),
        pcListings: paginatedResponse({
          items: [],
          total: 0,
          page: 1,
          limit: input.pcListingsLimit,
        }),
        limitedProfile: true,
        blockedByViewer: access.reason === PROFILE_ACCESS_REASONS.BLOCKED_BY_VIEWER,
      }
    }

    const [user, listings, pcListings] = await Promise.all([
      this.repository.profileIdentity(input.userId),
      this.repository.profileReports(input, access),
      this.repository.profilePcReports(input, access),
    ])
    if (!user) return ResourceError.user.notFound()
    return {
      ...user,
      trustLevel: getTrustLevel(user.trustScore).name,
      listings: { ...listings, items: withAppVoteCounts(listings.items) },
      pcListings: { ...pcListings, items: withAppVoteCounts(pcListings.items) },
      limitedProfile: false,
      blockedByViewer: false,
    }
  }

  // Private and viewer-blocked profiles stay readable in limited form; the other refusals throw.
  private async profileAccess(actor: Actor, userId: string) {
    const viewer = actor.type === 'user' ? actor : undefined
    const [accessRecord, blocks] = await Promise.all([
      this.repository.profileAccessRecord(userId),
      loadProfileBlockContext(this.userBlocks, viewer?.userId, userId),
    ])
    const access = evaluateProfileAccess(accessRecord, userId, {
      currentUserId: viewer?.userId,
      currentUserRole: viewer?.role,
      showNsfw: viewer?.showNsfw,
      blocks,
    })
    if (access.accessible) return access
    if (access.reason === PROFILE_ACCESS_REASONS.NOT_FOUND) return ResourceError.user.notFound()
    if (
      access.reason === PROFILE_ACCESS_REASONS.BANNED ||
      access.reason === PROFILE_ACCESS_REASONS.BLOCKED_BY_OWNER
    ) {
      return ResourceError.user.profileNotAccessible()
    }
    return access
  }

  async update(actor: Actor, input: z.output<typeof UpdateUserSchema>) {
    const { userId } = requireUserActor(actor)
    const user = await this.repository.updateSource(userId)
    if (!user) return ResourceError.user.notFound()

    const name = input.name?.trim()
    const nameChanged = name !== undefined && name !== (user.name ?? '').trim()
    const newName = nameChanged ? await this.checkedDisplayName(userId, name) : undefined

    const profile = await this.repository.updateProfile(userId, {
      name: newName,
      ...(input.bio !== undefined && { bio: input.bio ? sanitizeBio(input.bio) : null }),
    })
    await invalidateUser(userId)
    return { success: true as const, profile }
  }

  private async checkedDisplayName(userId: string, name: string) {
    const result = DisplayNameSchema.safeParse(name)
    if (!result.success) return AppError.badRequest(result.error.issues[0]?.message)
    if (await this.repository.displayNameOwner(result.data, userId)) {
      return ResourceError.user.usernameExists()
    }
    return result.data
  }

  getAdminUsers(actor: Actor, input: z.output<typeof GetAllUsersSchema>) {
    requireActorPermission(actor, PERMISSIONS.VIEW_USER_BANS)
    return this.repository.listAdmin(input)
  }

  statistics(actor: Actor) {
    requireActorPermission(actor, PERMISSIONS.VIEW_STATISTICS)
    return this.repository.statistics()
  }

  async updateRole(
    actor: Actor,
    input: z.output<typeof UpdateUserRoleSchema>,
  ): Promise<MutationSuccess> {
    const user = requireActorPermission(actor, PERMISSIONS.CHANGE_USER_ROLES)
    const target = await this.repository.roleHolder(input.userId)
    if (!target) return ResourceError.user.notFound()
    if (
      input.userId === user.userId &&
      roleIncludesRole(user.role, Role.ADMIN) &&
      !roleIncludesRole(input.role, Role.ADMIN)
    ) {
      return ResourceError.user.cannotDemoteSelf()
    }
    assertCanModify(user, target)
    if (
      input.role === Role.SUPER_ADMIN &&
      !hasPermission(user.permissions, PERMISSIONS.MODIFY_SUPER_ADMIN_USERS)
    ) {
      return ResourceError.user.needsPermissionToAssignSuperAdmin()
    }
    const changed = target.role !== input.role
    if (changed) {
      await this.repository.changeRole({
        userId: target.id,
        actorId: user.userId,
        oldRole: target.role,
        newRole: input.role,
      })
    }
    // Runs even when the role is already saved: an earlier attempt may have saved it and then failed
    // to reach Clerk.
    const storedRole = await this.repository.publishStoredRole(target.id, (stored) =>
      publishRoleToClerk(stored.clerkId, stored.role),
    )
    if (changed) await invalidateUser(input.userId)
    if (storedRole === null) return ResourceError.user.notFound()
    if (storedRole !== input.role) return ResourceError.user.roleChanged()
    return { success: true }
  }

  async delete(actor: Actor, userId: string): Promise<MutationSuccess> {
    const user = requireActorPermission(actor, PERMISSIONS.MANAGE_USERS)
    if (user.userId === userId) return ResourceError.user.cannotDeleteSelf()
    const target = await this.repository.roleHolder(userId)
    if (!target) return ResourceError.user.notFound()
    assertCanModify(user, target)
    await this.deleteAccount(userId)
    return { success: true }
  }

  search(actor: Actor, input: z.output<typeof SearchUsersSchema>) {
    requireActorPermission(actor, PERMISSIONS.VIEW_USER_BANS)
    return this.repository.search(input)
  }

  isVerifiedDeveloper(actor: Actor, emulatorId: string) {
    return this.developers.isVerified(requireUserActor(actor).userId, emulatorId)
  }
}

function assertCanModify(actor: UserActor, target: RoleHolder) {
  if (
    target.role === Role.SUPER_ADMIN &&
    !hasPermission(actor.permissions, PERMISSIONS.MODIFY_SUPER_ADMIN_USERS)
  ) {
    ResourceError.user.needsPermissionToModifySuperAdmin()
  }
}

function withAppVoteCounts<Report extends { voteCount: number }>(reports: Report[]) {
  return reports.map((report) => ({ ...report, _count: { votes: report.voteCount } }))
}
