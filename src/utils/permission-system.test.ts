import { describe, it, expect } from 'vitest'
import { Role } from '@orm'
import {
  hasPermission,
  hasAllPermissions,
  hasPermissionInContext,
  roleIncludesRole,
  PERMISSIONS,
  type PermissionKey,
  canBanUser,
} from './permission-system'
import type { TRPCContext } from '@/server/api/trpc'
import type { PrismaClient } from '@orm/client'

describe('Permission System', () => {
  // Test data setup
  const mockPermissions: PermissionKey[] = [
    PERMISSIONS.CREATE_LISTING,
    PERMISSIONS.EDIT_OWN_COMMENT,
    PERMISSIONS.VIEW_STATISTICS,
  ]

  const createMockContext = (permissions?: string[] | null, role?: Role): TRPCContext => ({
    session:
      permissions !== undefined
        ? {
            user: {
              id: 'test-user-id',
              email: 'test@example.com',
              name: 'Test User',
              role: role || Role.USER,
              permissions: permissions || [],
              showNsfw: false,
            },
          }
        : null,
    prisma: {} as PrismaClient,
    headers: {} as Headers,
  })

  describe('hasPermission', () => {
    describe('happy paths', () => {
      it('should return true when user has the required permission', () => {
        expect(hasPermission(mockPermissions, PERMISSIONS.CREATE_LISTING)).toBe(true)
        expect(hasPermission(mockPermissions, PERMISSIONS.EDIT_OWN_COMMENT)).toBe(true)
        expect(hasPermission(mockPermissions, PERMISSIONS.VIEW_STATISTICS)).toBe(true)
      })

      it('should handle string array permissions correctly', () => {
        const stringPermissions = ['custom_permission', 'another_permission']
        expect(hasPermission(stringPermissions, 'custom_permission')).toBe(true)
      })
    })

    describe('edge cases', () => {
      it('should return false when user lacks the required permission', () => {
        expect(hasPermission(mockPermissions, PERMISSIONS.MANAGE_USERS)).toBe(false)
        expect(hasPermission(mockPermissions, PERMISSIONS.APPROVE_GAMES)).toBe(false)
      })

      it('should return false for null permissions', () => {
        expect(hasPermission(null, PERMISSIONS.CREATE_LISTING)).toBe(false)
      })

      it('should return false for undefined permissions', () => {
        expect(hasPermission(undefined, PERMISSIONS.CREATE_LISTING)).toBe(false)
      })

      it('should return false for empty permissions array', () => {
        expect(hasPermission([], PERMISSIONS.CREATE_LISTING)).toBe(false)
      })

      it('should handle case sensitivity correctly', () => {
        expect(hasPermission(mockPermissions, 'CREATE_LISTING')).toBe(false)
        expect(hasPermission(mockPermissions, 'create_listing')).toBe(true)
      })
    })
  })

  describe('hasAllPermissions', () => {
    describe('happy paths', () => {
      it('should return true when user has all required permissions', () => {
        expect(
          hasAllPermissions(mockPermissions, [
            PERMISSIONS.CREATE_LISTING,
            PERMISSIONS.EDIT_OWN_COMMENT,
          ]),
        ).toBe(true)
      })

      it('should return true when checking single permission that exists', () => {
        expect(hasAllPermissions(mockPermissions, [PERMISSIONS.CREATE_LISTING])).toBe(true)
      })

      it('should return true when checking empty required permissions', () => {
        expect(hasAllPermissions(mockPermissions, [])).toBe(true)
      })
    })

    describe('edge cases', () => {
      it('should return false when user lacks any required permission', () => {
        expect(
          hasAllPermissions(mockPermissions, [
            PERMISSIONS.CREATE_LISTING,
            PERMISSIONS.MANAGE_USERS,
          ]),
        ).toBe(false)
      })

      it('should return false when user lacks all required permissions', () => {
        expect(
          hasAllPermissions(mockPermissions, [PERMISSIONS.MANAGE_USERS, PERMISSIONS.APPROVE_GAMES]),
        ).toBe(false)
      })

      it('should return false for null permissions', () => {
        expect(hasAllPermissions(null, [PERMISSIONS.CREATE_LISTING])).toBe(false)
      })

      it('should return false for undefined permissions', () => {
        expect(hasAllPermissions(undefined, [PERMISSIONS.CREATE_LISTING])).toBe(false)
      })

      it('should return false for empty permissions array', () => {
        expect(hasAllPermissions([], [PERMISSIONS.CREATE_LISTING])).toBe(false)
      })
    })
  })

  describe('Context-aware permission functions', () => {
    describe('hasPermissionInContext', () => {
      it('should return true when user has permission in context', () => {
        const ctx = createMockContext(mockPermissions)
        expect(hasPermissionInContext(ctx, PERMISSIONS.CREATE_LISTING)).toBe(true)
      })

      it('should return false when user lacks permission in context', () => {
        const ctx = createMockContext(mockPermissions)
        expect(hasPermissionInContext(ctx, PERMISSIONS.MANAGE_USERS)).toBe(false)
      })

      it('should return false when session is null', () => {
        const ctx = createMockContext()
        expect(hasPermissionInContext(ctx, PERMISSIONS.CREATE_LISTING)).toBe(false)
      })

      it('should return false when permissions are null in session', () => {
        const ctx = createMockContext(null)
        expect(hasPermissionInContext(ctx, PERMISSIONS.CREATE_LISTING)).toBe(false)
      })
    })
  })

  describe('roleIncludesRole', () => {
    describe('happy paths', () => {
      it('should return true for same role comparison', () => {
        expect(roleIncludesRole(Role.ADMIN, Role.ADMIN)).toBe(true)
        expect(roleIncludesRole(Role.USER, Role.USER)).toBe(true)
        expect(roleIncludesRole(Role.SUPER_ADMIN, Role.SUPER_ADMIN)).toBe(true)
      })

      it('should return true when user role is higher in hierarchy', () => {
        expect(roleIncludesRole(Role.ADMIN, Role.USER)).toBe(true)
        expect(roleIncludesRole(Role.ADMIN, Role.AUTHOR)).toBe(true)
        expect(roleIncludesRole(Role.ADMIN, Role.DEVELOPER)).toBe(true)
        expect(roleIncludesRole(Role.ADMIN, Role.MODERATOR)).toBe(true)
        expect(roleIncludesRole(Role.SUPER_ADMIN, Role.ADMIN)).toBe(true)
      })

      it('should respect the complete hierarchy', () => {
        // SUPER_ADMIN can do everything
        expect(roleIncludesRole(Role.SUPER_ADMIN, Role.USER)).toBe(true)
        expect(roleIncludesRole(Role.SUPER_ADMIN, Role.AUTHOR)).toBe(true)
        expect(roleIncludesRole(Role.SUPER_ADMIN, Role.DEVELOPER)).toBe(true)
        expect(roleIncludesRole(Role.SUPER_ADMIN, Role.MODERATOR)).toBe(true)
        expect(roleIncludesRole(Role.SUPER_ADMIN, Role.ADMIN)).toBe(true)

        // MODERATOR can act as USER, AUTHOR, DEVELOPER
        const result = roleIncludesRole(Role.MODERATOR, Role.USER)
        if (!result) {
          console.log('Debug - Role.MODERATOR:', Role.MODERATOR)
          console.log('Debug - Role.USER:', Role.USER)
          console.log('Debug - typeof Role.MODERATOR:', typeof Role.MODERATOR)
          console.log('Debug - typeof Role.USER:', typeof Role.USER)
        }
        expect(result).toBe(true)
        expect(roleIncludesRole(Role.MODERATOR, Role.AUTHOR)).toBe(true)
        expect(roleIncludesRole(Role.MODERATOR, Role.DEVELOPER)).toBe(true)
      })
    })

    describe('edge cases', () => {
      it('should return false when user role is lower in hierarchy', () => {
        expect(roleIncludesRole(Role.USER, Role.ADMIN)).toBe(false)
        expect(roleIncludesRole(Role.AUTHOR, Role.MODERATOR)).toBe(false)
        expect(roleIncludesRole(Role.DEVELOPER, Role.ADMIN)).toBe(false)
        expect(roleIncludesRole(Role.MODERATOR, Role.ADMIN)).toBe(false)
        expect(roleIncludesRole(Role.ADMIN, Role.SUPER_ADMIN)).toBe(false)
      })

      it('should return false for null/undefined user role', () => {
        expect(roleIncludesRole(null, Role.USER)).toBe(false)
        expect(roleIncludesRole(undefined, Role.USER)).toBe(false)
      })

      it('should handle all role transitions correctly', () => {
        // USER cannot act as any higher role
        expect(roleIncludesRole(Role.USER, Role.AUTHOR)).toBe(false)
        expect(roleIncludesRole(Role.USER, Role.DEVELOPER)).toBe(false)
        expect(roleIncludesRole(Role.USER, Role.MODERATOR)).toBe(false)
        expect(roleIncludesRole(Role.USER, Role.ADMIN)).toBe(false)
        expect(roleIncludesRole(Role.USER, Role.SUPER_ADMIN)).toBe(false)

        // AUTHOR can only act as USER
        expect(roleIncludesRole(Role.AUTHOR, Role.USER)).toBe(true)
        expect(roleIncludesRole(Role.AUTHOR, Role.DEVELOPER)).toBe(false)
        expect(roleIncludesRole(Role.AUTHOR, Role.MODERATOR)).toBe(false)
      })
    })
  })

  describe('canBanUser', () => {
    describe('happy paths', () => {
      it('should allow SUPER_ADMIN to ban any role', () => {
        expect(canBanUser(Role.SUPER_ADMIN, Role.USER)).toBe(true)
        expect(canBanUser(Role.SUPER_ADMIN, Role.ADMIN)).toBe(true)
        expect(canBanUser(Role.SUPER_ADMIN, Role.MODERATOR)).toBe(true)
      })
      it('should allow ADMIN to ban lower roles', () => {
        expect(canBanUser(Role.ADMIN, Role.USER)).toBe(true)
        expect(canBanUser(Role.ADMIN, Role.AUTHOR)).toBe(true)
        expect(canBanUser(Role.ADMIN, Role.DEVELOPER)).toBe(true)
        expect(canBanUser(Role.ADMIN, Role.MODERATOR)).toBe(true)
      })
      it('should allow MODERATOR to ban USER, AUTHOR, DEVELOPER', () => {
        expect(canBanUser(Role.MODERATOR, Role.USER)).toBe(true)
        expect(canBanUser(Role.MODERATOR, Role.AUTHOR)).toBe(true)
        expect(canBanUser(Role.MODERATOR, Role.DEVELOPER)).toBe(true)
      })
    })
    describe('edge cases', () => {
      it('should prevent banning of same or higher roles', () => {
        expect(canBanUser(Role.ADMIN, Role.ADMIN)).toBe(false)
        expect(canBanUser(Role.ADMIN, Role.SUPER_ADMIN)).toBe(false)
        expect(canBanUser(Role.MODERATOR, Role.MODERATOR)).toBe(false)
        expect(canBanUser(Role.MODERATOR, Role.ADMIN)).toBe(false)
      })
      it('should return false for null/undefined actor role', () => {
        expect(canBanUser(null, Role.USER)).toBe(false)
        expect(canBanUser(undefined, Role.USER)).toBe(false)
      })
      it('should return false for null/undefined target role', () => {
        expect(canBanUser(Role.ADMIN, null as any)).toBe(false)
        expect(canBanUser(Role.ADMIN, undefined as any)).toBe(false)
      })
    })
  })

  describe('PERMISSIONS constant', () => {
    it('should have unique permission values', () => {
      const values = Object.values(PERMISSIONS)
      const uniqueValues = new Set(values)
      expect(values.length).toBe(uniqueValues.size)
    })
  })
})
