import { type z } from 'zod'
import { UserRepository } from '@/features/users/server/user.repository'
import { type UserPrivacySettingsSchema } from '@/features/users/shared/user-output.schemas'
import { type RoleHolder } from '@/server/auth/actor'
import {
  type BlockRelation,
  UserBlockRepository,
} from '@/server/repositories/user-block.repository'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import type { PrismaRepositoryClient } from '@/server/persistence/prisma.repository'

export interface ProfileBlockContext {
  relation: BlockRelation
  hiddenUserIds: string[]
}

interface ProfileAccessContext {
  currentUserId?: string
  currentUserRole?: Role
  showNsfw?: boolean
  blocks?: ProfileBlockContext
}

const NO_BLOCKS: ProfileBlockContext = {
  relation: { viewerBlockedTarget: false, targetBlockedViewer: false },
  hiddenUserIds: [],
}

type PrivacySettings = z.output<typeof UserPrivacySettingsSchema>

export const PROFILE_ACCESS_REASONS = {
  NOT_FOUND: 'not_found',
  BANNED: 'banned',
  PRIVATE: 'private',
  BLOCKED_BY_VIEWER: 'blocked',
  BLOCKED_BY_OWNER: 'blocked_by_owner',
} as const

type ProfileAccessReason = (typeof PROFILE_ACCESS_REASONS)[keyof typeof PROFILE_ACCESS_REASONS]

interface AccessibleProfile {
  accessible: true
  isBanned: boolean
  canViewBannedUsers: boolean
  isOwner: boolean
  isMod: boolean
  showNsfw: boolean
  privacySettings: PrivacySettings
  hiddenUserIds: string[]
}

interface InaccessibleProfile {
  accessible: false
  reason: ProfileAccessReason
}

export type ProfileAccessResult = AccessibleProfile | InaccessibleProfile

export function canSeeVotingActivity(
  access: Pick<AccessibleProfile, 'isOwner' | 'isMod' | 'privacySettings'>,
) {
  return access.isOwner || access.isMod || access.privacySettings.showVotingActivity
}

export const PRIVATE_PROFILE_SETTINGS: PrivacySettings = {
  profilePublic: false,
  showVotingActivity: false,
  allowFollows: false,
  allowFriendRequests: false,
  followersVisible: false,
  followingVisible: false,
}

export function followAccess(access: ProfileAccessResult, viewer?: RoleHolder) {
  const settings = access.accessible ? access.privacySettings : PRIVATE_PROFILE_SETTINGS
  const bypass = access.accessible && (access.isOwner || access.isMod)
  return {
    followersVisible: bypass || settings.followersVisible,
    followingVisible: bypass || settings.followingVisible,
    hiddenUserIds: access.accessible ? access.hiddenUserIds : [],
    allowFollows: settings.allowFollows,
    allowFriendRequests: settings.allowFriendRequests,
    bypass,
    viewer,
  }
}

export async function checkProfileAccess(
  prisma: PrismaRepositoryClient,
  targetUserId: string,
  ctx: ProfileAccessContext,
): Promise<ProfileAccessResult> {
  const [user, blocks] = await Promise.all([
    new UserRepository(prisma).profileAccessRecord(targetUserId),
    loadProfileBlockContext(new UserBlockRepository(prisma), ctx.currentUserId, targetUserId),
  ])
  return evaluateProfileAccess(user, targetUserId, { ...ctx, blocks })
}

export async function loadProfileBlockContext(
  blocks: UserBlockRepository,
  viewerId: string | undefined,
  targetUserId: string,
): Promise<ProfileBlockContext> {
  if (!viewerId) return NO_BLOCKS
  const [relation, hiddenUserIds] = await Promise.all([
    viewerId === targetUserId ? NO_BLOCKS.relation : blocks.relation(viewerId, targetUserId),
    blocks.hiddenUserIds(viewerId),
  ])
  return { relation, hiddenUserIds }
}

export function evaluateProfileAccess(
  user: Awaited<ReturnType<UserRepository['profileAccessRecord']>>,
  targetUserId: string,
  ctx: ProfileAccessContext,
): ProfileAccessResult {
  if (!user) return { accessible: false, reason: PROFILE_ACCESS_REASONS.NOT_FOUND }

  const isBanned = user.userBans.length > 0
  const canViewBannedUsers = roleIncludesRole(ctx.currentUserRole, Role.MODERATOR)
  const isOwner = ctx.currentUserId === targetUserId
  const isMod = canViewBannedUsers

  if (isBanned && !canViewBannedUsers) {
    return { accessible: false, reason: PROFILE_ACCESS_REASONS.BANNED }
  }

  const blocks = ctx.blocks ?? NO_BLOCKS
  if (blocks.relation.targetBlockedViewer) {
    return { accessible: false, reason: PROFILE_ACCESS_REASONS.BLOCKED_BY_OWNER }
  }
  if (blocks.relation.viewerBlockedTarget) {
    return { accessible: false, reason: PROFILE_ACCESS_REASONS.BLOCKED_BY_VIEWER }
  }

  const privacySettings: PrivacySettings = {
    profilePublic: user.settings?.profilePublic ?? true,
    showVotingActivity: user.settings?.showVotingActivity ?? true,
    allowFollows: user.settings?.allowFollows ?? true,
    allowFriendRequests: user.settings?.allowFriendRequests ?? true,
    followersVisible: user.settings?.followersVisible ?? true,
    followingVisible: user.settings?.followingVisible ?? true,
  }

  if (!privacySettings.profilePublic && !isOwner && !isMod) {
    return { accessible: false, reason: PROFILE_ACCESS_REASONS.PRIVATE }
  }

  return {
    accessible: true,
    isBanned,
    canViewBannedUsers,
    isOwner,
    isMod,
    showNsfw: ctx.showNsfw ?? false,
    privacySettings,
    hiddenUserIds: blocks.hiddenUserIds,
  }
}
