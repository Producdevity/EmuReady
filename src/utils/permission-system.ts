import { type Maybe } from '@/types/utils'
import { Role } from '@orm'
import type { TRPCContext } from '@/server/api/trpc'

export function hasPermission(
  userPermissions: string[] | undefined | null,
  requiredPermission: string,
): boolean {
  if (!userPermissions || userPermissions.length === 0) return false

  return userPermissions.includes(requiredPermission)
}

export function hasAnyPermission(
  userPermissions: string[] | undefined | null,
  requiredPermissions: string[],
): boolean {
  if (!userPermissions || userPermissions.length === 0) return false

  return requiredPermissions.some((permission) => userPermissions.includes(permission))
}

export function hasAllPermissions(
  userPermissions: string[] | undefined | null,
  requiredPermissions: string[],
): boolean {
  if (!userPermissions || userPermissions.length === 0) return false

  return requiredPermissions.every((permission) => userPermissions.includes(permission))
}

export function hasPermissionInContext(ctx: TRPCContext, requiredPermission: string): boolean {
  return hasPermission(ctx.session?.user?.permissions, requiredPermission)
}

export function hasAnyPermissionInContext(
  ctx: TRPCContext,
  requiredPermissions: string[],
): boolean {
  return hasAnyPermission(ctx.session?.user?.permissions, requiredPermissions)
}

export function hasAllPermissionsInContext(
  ctx: TRPCContext,
  requiredPermissions: string[],
): boolean {
  return hasAllPermissions(ctx.session?.user?.permissions, requiredPermissions)
}

export const PERMISSIONS = {
  // Content Management
  CREATE_LISTING: 'create_listing',
  APPROVE_LISTINGS: 'approve_listings',
  EDIT_ANY_LISTING: 'edit_any_listing',
  DELETE_ANY_LISTING: 'delete_any_listing',

  // Comment Management
  EDIT_OWN_COMMENT: 'edit_own_comment',
  DELETE_OWN_COMMENT: 'delete_own_comment',
  EDIT_ANY_COMMENT: 'edit_any_comment',
  DELETE_ANY_COMMENT: 'delete_any_comment',

  // Game Management
  EDIT_GAMES: 'edit_games',
  DELETE_GAMES: 'delete_games',
  MANAGE_GAMES: 'manage_games',
  APPROVE_GAMES: 'approve_games',

  // Emulator Management
  MANAGE_EMULATORS: 'manage_emulators',
  MANAGE_CUSTOM_FIELDS: 'manage_custom_fields',
  MANAGE_EMULATOR_VERIFIED_DEVELOPERS: 'manage_emulator_verified_developers',

  // User Management
  MANAGE_USERS: 'manage_users',
  CHANGE_USER_ROLES: 'change_user_roles',
  MODIFY_SUPER_ADMIN_USERS: 'modify_super_admin_users',

  // User Moderation
  VIEW_USER_BANS: 'view_user_bans',
  MANAGE_USER_BANS: 'manage_user_bans',

  // System Access
  ACCESS_ADMIN_PANEL: 'access_admin_panel',
  VIEW_STATISTICS: 'view_statistics',
  VIEW_LOGS: 'view_logs',

  // Permission Management
  MANAGE_PERMISSIONS: 'manage_permissions',
  VIEW_PERMISSION_LOGS: 'view_permission_logs',

  // Trust System
  MANAGE_TRUST_SYSTEM: 'manage_trust_system',
  VIEW_TRUST_LOGS: 'view_trust_logs',

  // Device Management
  MANAGE_DEVICES: 'manage_devices',
  MANAGE_BADGES: 'manage_badges',

  // System Management
  MANAGE_SYSTEMS: 'manage_systems',
  MANAGE_PERFORMANCE_SCALES: 'manage_performance_scales',
} as const

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

export const ROLE_HIERARCHY: Role[] = [
  Role.USER,
  Role.AUTHOR,
  Role.DEVELOPER,
  Role.MODERATOR,
  Role.ADMIN,
  Role.SUPER_ADMIN,
]

// Utility to check if a role hierarchically includes another role (backward compatibility)
export function roleIncludesRole(userRole: Maybe<Role>, requiredRole: Role): boolean {
  if (!userRole) return false

  const userRoleIndex = ROLE_HIERARCHY.indexOf(userRole)
  const requiredRoleIndex = ROLE_HIERARCHY.indexOf(requiredRole)

  return userRoleIndex >= requiredRoleIndex
}

export function canBanUser(actorRole: Maybe<Role>, targetRole: Role): boolean {
  if (!actorRole || !targetRole) return false
  if (actorRole === Role.SUPER_ADMIN) return true // Super admin is basically God

  const actorRoleIndex = ROLE_HIERARCHY.indexOf(actorRole)
  const targetRoleIndex = ROLE_HIERARCHY.indexOf(targetRole)

  if (actorRoleIndex < 0 || targetRoleIndex < 0) return false

  // Can only ban users when actor's role is higher than target's role
  return actorRoleIndex > targetRoleIndex
}
