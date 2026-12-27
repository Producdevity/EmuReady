import { ConnectionsRepository } from '@/features/social/server/connections.repository'
import { SocialService } from '@/features/social/server/social.service'
import {
  checkProfileAccess,
  PROFILE_ACCESS_REASONS,
  PRIVATE_PROFILE_SETTINGS,
} from '@/features/users/server/profile-access.service'
import { ResourceError } from '@/lib/errors'
import { bypassesSettingVisibility } from '@/server/policies/setting-visibility.policy'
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
      const settings = access.accessible ? access.privacySettings : PRIVATE_PROFILE_SETTINGS
      const bypass = bypassesSettingVisibility(userId, {
        requestingUserId: viewer?.id,
        requestingUserRole: viewer?.role,
      })
      return {
        followersVisible: bypass || settings.followersVisible,
        followingVisible: bypass || settings.followingVisible,
        hiddenUserIds: access.accessible ? access.hiddenUserIds : [],
        allowFollows: settings.allowFollows,
        allowFriendRequests: settings.allowFriendRequests,
        bypass,
        viewer,
      }
    },
  )
}
