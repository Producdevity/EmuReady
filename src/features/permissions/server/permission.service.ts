import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import {
  type AssignPermissionToRoleSchema,
  type BulkPermissionActionSchema,
  type BulkUpdateRolePermissionsSchema,
  type CreatePermissionSchema,
  type GetAllPermissionsSchema,
  type GetPermissionMatrixSchema,
  type GetRolePermissionsSchema,
  type RemovePermissionFromRoleSchema,
  type UpdatePermissionSchema,
} from '@/schemas/permission'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { paginate } from '@/server/utils/pagination'
import { PermissionActionType, Role } from '@orm/client'
import { PermissionRepository, type RoleAssignment } from './permission.repository'

type BulkActionResult = RoleAssignment &
  (
    | { success: boolean; action: 'assigned' | 'already_assigned' | 'removed' | 'not_found' }
    | { success: false; error: 'operation_failed' }
  )

export class PermissionService {
  constructor(private readonly repository: PermissionRepository) {}

  async list(input: z.output<typeof GetAllPermissionsSchema>) {
    const {
      search,
      category,
      sortField = 'label',
      sortDirection = 'asc',
      page = 1,
      limit = 50,
      includeSystemOnly,
    } = input || {}

    const { permissions, total } = await this.repository.list({
      filter: { search, category, includeSystemOnly },
      sortField,
      sortDirection,
      take: limit,
      skip: (page - 1) * limit,
    })

    return {
      permissions: permissions.map((permission) => ({
        ...permission,
        assignedRoles: permission.rolePermissions.map((rp) => rp.role),
        roleCount: permission._count.rolePermissions,
      })),
      pagination: paginate({ total, page, limit }),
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

  async create(actorId: string, input: z.output<typeof CreatePermissionSchema>) {
    const existingPermission = await this.repository.findByKey(input.key)

    if (existingPermission) {
      return ResourceError.permission.alreadyExists('key')
    }

    const permission = await this.repository.create(input)

    await this.repository.recordAction({
      userId: actorId,
      action: PermissionActionType.PERMISSION_CREATED,
      permissionId: permission.id,
      metadata: {
        permissionKey: permission.key,
        permissionLabel: permission.label,
      },
    })

    return permission
  }

  async update(actorId: string, input: z.output<typeof UpdatePermissionSchema>) {
    const existingPermission = await this.repository.findById(input.id)

    if (!existingPermission) return ResourceError.permission.notFound()

    const { id, ...updateData } = input

    const permission = await this.repository.update(id, updateData)

    await this.repository.recordAction({
      userId: actorId,
      action: PermissionActionType.PERMISSION_UPDATED,
      permissionId: permission.id,
      metadata: { oldValues: existingPermission, newValues: updateData },
    })

    return permission
  }

  async delete(actorId: string, id: string) {
    const permission = await this.repository.findWithRoleCount(id)

    if (!permission) return ResourceError.permission.notFound()

    if (permission.isSystem) return ResourceError.permission.systemCannotBeDeleted()

    if (permission._count.rolePermissions > 0) {
      return ResourceError.permission.inUse(permission._count.rolePermissions)
    }

    await this.repository.delete(id)

    await this.repository.recordAction({
      userId: actorId,
      action: PermissionActionType.PERMISSION_DELETED,
      metadata: { deletedPermission: permission },
    })

    return { success: true }
  }

  rolePermissions(input: z.output<typeof GetRolePermissionsSchema>) {
    return this.repository.listAssignments(input.role)
  }

  async assignToRole(actorId: string, input: z.output<typeof AssignPermissionToRoleSchema>) {
    const existingAssignment = await this.repository.findAssignment(input)

    if (existingAssignment) {
      return AppError.conflict('Permission is already assigned to this role')
    }

    const permission = await this.repository.findById(input.permissionId)

    if (!permission) return ResourceError.permission.notFound()

    const rolePermission = await this.repository.createAssignment(input, actorId)

    await this.repository.recordAction({
      userId: actorId,
      action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
      targetRole: input.role,
      permissionId: input.permissionId,
      metadata: { permissionKey: permission.key },
    })

    return rolePermission
  }

  async removeFromRole(actorId: string, input: z.output<typeof RemovePermissionFromRoleSchema>) {
    const rolePermission = await this.repository.findAssignmentWithPermission(input)

    if (!rolePermission) return AppError.notFound('Permission assignment')

    await this.repository.deleteAssignment(input)

    await this.repository.recordAction({
      userId: actorId,
      action: PermissionActionType.ROLE_PERMISSION_REMOVED,
      targetRole: input.role,
      permissionId: input.permissionId,
      metadata: { permissionKey: rolePermission.permission.key },
    })

    return { success: true }
  }

  async replaceRolePermissions(
    actorId: string,
    input: z.output<typeof BulkUpdateRolePermissionsSchema>,
  ) {
    const { role, permissionIds } = input

    const foundCount = await this.repository.countByIds(permissionIds)

    if (foundCount !== permissionIds.length) {
      return AppError.notFound('One or more permissions')
    }

    const currentPermissionIds = await this.repository.listAssignedPermissionIds(role)

    await this.repository.replaceRoleAssignments({
      role,
      permissionIds,
      assignedBy: actorId,
      logEntry: {
        userId: actorId,
        action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
        targetRole: role,
        metadata: {
          bulkUpdate: true,
          oldPermissions: currentPermissionIds,
          newPermissions: permissionIds,
          addedPermissions: permissionIds.filter((id) => !currentPermissionIds.includes(id)),
          removedPermissions: currentPermissionIds.filter((id) => !permissionIds.includes(id)),
        },
      },
    })

    return { success: true }
  }

  async matrix(input: z.output<typeof GetPermissionMatrixSchema>) {
    const { includeSystemPermissions = true } = input || {}

    const permissions = await this.repository.listWithRoles(includeSystemPermissions)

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

  async bulkAction(actorId: string, input: z.output<typeof BulkPermissionActionSchema>) {
    const { action, rolePermissions } = input

    const results: BulkActionResult[] = []

    for (const rp of rolePermissions) {
      try {
        if (action === 'assign') {
          const existing = await this.repository.findAssignment(rp)

          if (!existing) {
            await this.repository.createAssignment(rp, actorId)
            results.push({ ...rp, success: true, action: 'assigned' })
          } else {
            results.push({ ...rp, success: false, action: 'already_assigned' })
          }
        } else if (action === 'remove') {
          if (await this.repository.deleteAssignmentIfExists(rp)) {
            results.push({ ...rp, success: true, action: 'removed' })
          } else {
            results.push({ ...rp, success: false, action: 'not_found' })
          }
        }
      } catch {
        results.push({ ...rp, success: false, error: 'operation_failed' })
      }
    }

    await this.repository.recordAction({
      userId: actorId,
      action:
        action === 'assign'
          ? PermissionActionType.ROLE_PERMISSION_ASSIGNED
          : PermissionActionType.ROLE_PERMISSION_REMOVED,
      metadata: { bulkAction: true, action, results },
    })

    return {
      results,
      summary: {
        total: results.length,
        successful: results.filter((r) => r.success).length,
        failed: results.filter((r) => !r.success).length,
      },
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
