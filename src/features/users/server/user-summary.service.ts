import { ResourceError } from '@/lib/errors'
import { getTrustLevel } from '@/lib/trust/config'
import { type RoleHolder } from '@/server/auth/actor'
import { type Role, type PrismaClient } from '@orm/client'
import {
  canSeeVotingActivity,
  checkProfileAccess,
  PROFILE_ACCESS_REASONS,
  type ProfileAccessResult,
} from './profile-access.service'
import { UserSummaryRepository } from './user-summary.repository'
import { UserRepository } from './user.repository'

type CheckProfileAccess = (
  userId: string,
  viewer: { currentUserId: string; currentUserRole: Role; showNsfw: boolean },
) => Promise<ProfileAccessResult>

export class UserSummaryService {
  constructor(
    private readonly repository: UserSummaryRepository,
    private readonly users: UserRepository,
    private readonly checkAccess: CheckProfileAccess,
  ) {}

  async trust(userId: string) {
    const user = await this.repository.trust(userId)
    if (!user) return ResourceError.user.notFound()

    return { trustScore: user.trustScore, trustLevel: getTrustLevel(user.trustScore) }
  }

  async trustWithName(userId: string) {
    const user = await this.repository.trustWithName(userId)
    if (!user) return ResourceError.user.notFound()

    return {
      trustScore: user.trustScore,
      trustLevel: getTrustLevel(user.trustScore),
      userName: user.name,
    }
  }

  async ownProfile(userId: string) {
    const [user, totals, received] = await Promise.all([
      this.repository.ownProfile(userId),
      this.repository.approvedReportTotals(userId),
      this.users.receivedReportVoteSummary(userId),
    ])
    return user && { ...user, ...totals, votesReceived: received.total }
  }

  async profile(userId: string, viewer: RoleHolder & { showNsfw: boolean }) {
    const access = await this.checkAccess(userId, {
      currentUserId: viewer.id,
      currentUserRole: viewer.role,
      showNsfw: viewer.showNsfw,
    })

    if (!access.accessible) {
      if (access.reason === PROFILE_ACCESS_REASONS.NOT_FOUND) return null
      if (
        access.reason === PROFILE_ACCESS_REASONS.BANNED ||
        access.reason === PROFILE_ACCESS_REASONS.BLOCKED_BY_OWNER
      ) {
        return ResourceError.user.profileNotAccessible()
      }

      const user = await this.repository.basicProfile(userId)
      if (!user) return null
      return {
        ...user,
        bio: null,
        _count: { listings: 0, votes: 0, comments: 0 },
        blockedByViewer: access.reason === PROFILE_ACCESS_REASONS.BLOCKED_BY_VIEWER,
      }
    }

    const user = await this.users.mobileProfile(userId, access)
    if (!user) return null
    const votes = canSeeVotingActivity(access) ? user._count.votes : 0
    return { ...user, _count: { ...user._count, votes }, blockedByViewer: false }
  }
}

export function createUserSummaryService(prisma: PrismaClient): UserSummaryService {
  return new UserSummaryService(
    new UserSummaryRepository(prisma),
    new UserRepository(prisma),
    (userId, viewer) => checkProfileAccess(prisma, userId, viewer),
  )
}
