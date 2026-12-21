import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import {
  type AssignPermissionToRoleSchema,
  type BulkUpdateRolePermissionsSchema,
  type CreatePermissionSchema,
  type GetAllPermissionsSchema,
  type GetPermissionMatrixSchema,
  type GetRolePermissionsSchema,
  type RemovePermissionFromRoleSchema,
  type UpdatePermissionSchema,
} from '@/schemas/permission'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { Prisma, PermissionActionType, Role } from '@orm/client'
import { assertRoleKeepsPermissionAdmin } from './permission.policy'
import { PermissionRepository } from './permission.repository'

export class PermissionService {
  constructor(private readonly repository: PermissionRepository) {}

  async list(input: z.output<typeof GetAllPermissionsSchema>) {
    const pagination = resolvePagination(input)
    const { permissions, total } = await this.repository.list({
      filter: input,
      sortField: input.sortField ?? 'label',
      sortDirection: input.sortDirection ?? Prisma.SortOrder.asc,
      pagination,
    })

    return {
      permissions: permissions.map((permission) => ({
        ...permission,
        assignedRoles: permission.rolePermissions.map((rp) => rp.role),
        roleCount: permission._count.rolePermissions,
      })),
      pagination: paginationResult(total, pagination),
    }
  }

  async byId(id: string) {
    const permission = await this.repository.findDetail(id)

    if (!permission) return AppError.notFound('Permission')

    return {
      ...permission,
      assignedRoles: permission.rolePermissions,
    }
  }

  create(actorId: string, input: z.output<typeof CreatePermissionSchema>) {
    return this.repository.transaction(async (repository) => {
      if (await repository.findByKey(input.key)) {
        return ResourceError.permission.alreadyExists(input.key)
      }

      const permission = await repository.create(input)
      await repository.recordAction({
        userId: actorId,
        action: PermissionActionType.PERMISSION_CREATED,
        permissionId: permission.id,
        metadata: { permissionKey: permission.key, permissionLabel: permission.label },
      })
      return permission
    })
  }

  update(actorId: string, input: z.output<typeof UpdatePermissionSchema>) {
    const { id, ...updateData } = input
    return this.repository.transaction(async (repository) => {
      const existingPermission = await repository.findById(id)
      if (!existingPermission) return ResourceError.permission.notFound()

      const permission = await repository.update(id, updateData)
      await repository.recordAction({
        userId: actorId,
        action: PermissionActionType.PERMISSION_UPDATED,
        permissionId: permission.id,
        metadata: { oldValues: existingPermission, newValues: updateData },
      })
      return permission
    })
  }

  delete(actorId: string, id: string) {
    return this.repository.transaction(async (repository) => {
      const permission = await repository.findWithRoleCount(id)
      if (!permission) return ResourceError.permission.notFound()
      if (permission.isSystem) return ResourceError.permission.systemCannotBeDeleted()
      if (permission._count.rolePermissions > 0) {
        return ResourceError.permission.inUse(permission._count.rolePermissions)
      }

      await repository.delete(id)
      await repository.recordAction({
        userId: actorId,
        action: PermissionActionType.PERMISSION_DELETED,
        metadata: { deletedPermission: permission },
      })
      return { success: true }
    })
  }

  rolePermissions(input: z.output<typeof GetRolePermissionsSchema>) {
    return this.repository.listAssignments(input.role)
  }

  assignToRole(actorId: string, input: z.output<typeof AssignPermissionToRoleSchema>) {
    return this.repository.transaction(async (repository) => {
      if (await repository.findAssignment(input)) {
        return AppError.conflict('Permission is already assigned to this role')
      }
      const permission = await repository.findById(input.permissionId)
      if (!permission) return ResourceError.permission.notFound()

      const rolePermission = await repository.createAssignment(input, actorId)
      await repository.recordAction({
        userId: actorId,
        action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
        targetRole: input.role,
        permissionId: input.permissionId,
        metadata: { permissionKey: permission.key },
      })
      return rolePermission
    })
  }

  removeFromRole(actorId: string, input: z.output<typeof RemovePermissionFromRoleSchema>) {
    return this.repository.transaction(async (repository) => {
      const rolePermission = await repository.findAssignmentWithPermission(input)
      if (!rolePermission) return AppError.notFound('Permission assignment')
      assertRoleKeepsPermissionAdmin(input.role, [rolePermission.permission.key])

      await repository.deleteAssignment(input)
      await repository.recordAction({
        userId: actorId,
        action: PermissionActionType.ROLE_PERMISSION_REMOVED,
        targetRole: input.role,
        permissionId: input.permissionId,
        metadata: { permissionKey: rolePermission.permission.key },
      })
      return { success: true }
    })
  }

  replaceRolePermissions(actorId: string, input: z.output<typeof BulkUpdateRolePermissionsSchema>) {
    const { role } = input
    const permissionIds = [...new Set(input.permissionIds)]
    return this.repository.transaction(async (repository) => {
      const currentIds = await repository.listAssignedPermissionIds(role)
      const addedIds = permissionIds.filter((id) => !currentIds.includes(id))
      const removedIds = currentIds.filter((id) => !permissionIds.includes(id))
      const known = await repository.findKeysByIds([...permissionIds, ...removedIds])
      if (known.length !== permissionIds.length + removedIds.length) {
        return AppError.notFound('One or more permissions')
      }
      assertRoleKeepsPermissionAdmin(
        role,
        known.filter((permission) => removedIds.includes(permission.id)).map(({ key }) => key),
      )

      await repository.changeRoleAssignments({ role, addedIds, removedIds, assignedBy: actorId })
      const change = { bulkUpdate: true, oldPermissions: currentIds, newPermissions: permissionIds }
      if (addedIds.length > 0) {
        await repository.recordAction({
          userId: actorId,
          action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
          targetRole: role,
          metadata: { ...change, permissionIds: addedIds },
        })
      }
      if (removedIds.length > 0) {
        await repository.recordAction({
          userId: actorId,
          action: PermissionActionType.ROLE_PERMISSION_REMOVED,
          targetRole: role,
          metadata: { ...change, permissionIds: removedIds },
        })
      }
      return { success: true }
    })
  }

  async matrix(input: z.output<typeof GetPermissionMatrixSchema>) {
    const permissions = await this.repository.listWithRoles(input.includeSystemPermissions)

    const roles = Object.values(Role)

    const matrix = permissions.map((permission) => ({
      id: permission.id,
      key: permission.key,
      label: permission.label,
      description: permission.description,
      category: permission.category,
      isSystem: permission.isSystem,
      roles: roleGrants(permission.rolePermissions.map((rolePermission) => rolePermission.role)),
    }))

    return {
      permissions: matrix,
      roles,
      categories: Array.from(new Set(permissions.map((p) => p.category))).filter(Boolean),
    }
  }
}

function roleGrants(granted: Role[]): Record<Role, boolean> {
  return {
    [Role.USER]: granted.includes(Role.USER),
    [Role.AUTHOR]: granted.includes(Role.AUTHOR),
    [Role.DEVELOPER]: granted.includes(Role.DEVELOPER),
    [Role.MODERATOR]: granted.includes(Role.MODERATOR),
    [Role.ADMIN]: granted.includes(Role.ADMIN),
    [Role.SUPER_ADMIN]: granted.includes(Role.SUPER_ADMIN),
  }
}

export function createPermissionService(prisma: PrismaRepositoryClient): PermissionService {
  return new PermissionService(new PermissionRepository(prisma))
}
