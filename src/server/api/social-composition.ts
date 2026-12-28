import { ConnectionsRepository } from '@/features/social/server/connections.repository'
import { SocialService } from '@/features/social/server/social.service'
import {
  checkProfileAccess,
  followAccess,
  PROFILE_ACCESS_REASONS,
} from '@/features/users/server/profile-access.service'
import { ResourceError } from '@/lib/errors'
import { SocialRepository } from '@/server/repositories/social.repository'
import type { PrismaClient } from '@orm/client'

export function createSocialService(prisma: PrismaClient) {
  return new SocialService(
    new SocialRepository(prisma),
    new ConnectionsRepository(prisma),
    async (userId, viewer) => {
      const access = await checkProfileAccess(prisma, userId, {
        currentUserId: viewer?.id,
        currentUserRole: viewer?.role,
      })
      if (!access.accessible) {
        if (access.reason === PROFILE_ACCESS_REASONS.NOT_FOUND) return ResourceError.user.notFound()
        if (access.reason !== PROFILE_ACCESS_REASONS.PRIVATE)
          return ResourceError.user.profileNotAccessible()
      }
      return followAccess(access, viewer)
    },
  )
}
