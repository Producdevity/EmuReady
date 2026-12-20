import { ResourceError } from '@/lib/errors'
import { getTrustLevel } from '@/lib/trust/config'
import { type RoleHolder } from '@/server/auth/actor'
import { type Role, type PrismaClient } from '@orm/client'
import {
  checkProfileAccess,
  PROFILE_ACCESS_REASONS,
  type ProfileAccessResult,
} from './profile-access.service'
import { UserSummaryRepository } from './user-summary.repository'

type CheckProfileAccess = (
  userId: string,
  viewer: { currentUserId: string; currentUserRole: Role },
) => Promise<ProfileAccessResult>

export class UserSummaryService {
  constructor(
    private readonly repository: UserSummaryRepository,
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

  async profile(userId: string, viewer: RoleHolder) {
    const access = await this.checkAccess(userId, {
      currentUserId: viewer.id,
      currentUserRole: viewer.role,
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
        blockedByViewer: access.reason === PROFILE_ACCESS_REASONS.BLOCKED,
      }
    }

    const user = await this.repository.profileWithCounts(userId)
    return user ? { ...user, blockedByViewer: false } : null
  }
}

export function createUserSummaryService(prisma: PrismaClient): UserSummaryService {
  return new UserSummaryService(new UserSummaryRepository(prisma), (userId, viewer) =>
    checkProfileAccess(prisma, userId, viewer),
  )
}
