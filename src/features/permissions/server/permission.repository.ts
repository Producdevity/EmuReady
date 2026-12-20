import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type PermissionActionType, type Prisma, type Role } from '@orm/client'
import {
  PERMISSION_DETAIL_INCLUDE,
  PERMISSION_LIST_INCLUDE,
  PERMISSION_MATRIX_ORDER_BY,
  PERMISSION_ROLE_COUNT_INCLUDE,
  PERMISSION_ROLES_INCLUDE,
  ROLE_PERMISSION_LIST_INCLUDE,
  ROLE_PERMISSION_LIST_ORDER_BY,
  ROLE_PERMISSION_PERMISSION_ID_SELECT,
  ROLE_PERMISSION_WITH_PERMISSION_INCLUDE,
  permissionListOrderBy,
  permissionListWhere,
  type PermissionListFilter,
} from './persistence/permission.prisma'

export interface PermissionListQuery {
  filter: PermissionListFilter
  sortField: 'label' | 'key' | 'category' | 'createdAt' | 'updatedAt'
  sortDirection: Prisma.SortOrder
  take: number
  skip: number
}

export interface PermissionActionEntry {
  userId: string
  action: PermissionActionType
  targetRole?: Role
  permissionId?: string
  metadata: Prisma.InputJsonValue
}

export type RoleAssignment = {
  role: Role
  permissionId: string
}

export interface RolePermissionReplacement {
  role: Role
  permissionIds: string[]
  assignedBy: string
  logEntry: PermissionActionEntry
}

export class PermissionRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async list(query: PermissionListQuery) {
    const where = permissionListWhere(query.filter)
    const [permissions, total] = await Promise.all([
      this.prisma.permission.findMany({
        where,
        orderBy: permissionListOrderBy(query.sortField, query.sortDirection),
        skip: query.skip,
        take: query.take,
        include: PERMISSION_LIST_INCLUDE,
      }),
      this.prisma.permission.count({ where }),
    ])
    return { permissions, total }
  }

  findDetail(id: string) {
    return this.prisma.permission.findUnique({
      where: { id },
      include: PERMISSION_DETAIL_INCLUDE,
    })
  }

  findByKey(key: string) {
    return this.prisma.permission.findUnique({ where: { key } })
  }

  findById(id: string) {
    return this.prisma.permission.findUnique({ where: { id } })
  }

  findWithRoleCount(id: string) {
    return this.prisma.permission.findUnique({
      where: { id },
      include: PERMISSION_ROLE_COUNT_INCLUDE,
    })
  }

  countByIds(ids: string[]) {
    return this.prisma.permission.count({ where: { id: { in: ids } } })
  }

  create(data: Prisma.PermissionUncheckedCreateInput) {
    return this.prisma.permission.create({ data })
  }

  update(id: string, data: Prisma.PermissionUncheckedUpdateInput) {
    return this.prisma.permission.update({ where: { id }, data })
  }

  async delete(id: string) {
    await this.prisma.permission.delete({ where: { id } })
  }

  listWithRoles(includeSystemPermissions: boolean) {
    return this.prisma.permission.findMany({
      where: includeSystemPermissions ? {} : { isSystem: false },
      orderBy: PERMISSION_MATRIX_ORDER_BY,
      include: PERMISSION_ROLES_INCLUDE,
    })
  }

  listAssignments(role: Role | undefined) {
    return this.prisma.rolePermission.findMany({
      where: role ? { role } : {},
      include: ROLE_PERMISSION_LIST_INCLUDE,
      orderBy: ROLE_PERMISSION_LIST_ORDER_BY,
    })
  }

  async listAssignedPermissionIds(role: Role) {
    const assignments = await this.prisma.rolePermission.findMany({
      where: { role },
      select: ROLE_PERMISSION_PERMISSION_ID_SELECT,
    })
    return assignments.map((assignment) => assignment.permissionId)
  }

  findAssignment(assignment: RoleAssignment) {
    return this.prisma.rolePermission.findUnique({
      where: { role_permissionId: assignment },
    })
  }

  findAssignmentWithPermission(assignment: RoleAssignment) {
    return this.prisma.rolePermission.findUnique({
      where: { role_permissionId: assignment },
      include: ROLE_PERMISSION_WITH_PERMISSION_INCLUDE,
    })
  }

  createAssignment(assignment: RoleAssignment, assignedBy: string) {
    return this.prisma.rolePermission.create({
      data: { ...assignment, assignedBy },
      include: ROLE_PERMISSION_WITH_PERMISSION_INCLUDE,
    })
  }

  async deleteAssignment(assignment: RoleAssignment) {
    await this.prisma.rolePermission.delete({ where: { role_permissionId: assignment } })
  }

  async deleteAssignmentIfExists(assignment: RoleAssignment) {
    const { count } = await this.prisma.rolePermission.deleteMany({ where: assignment })
    return count > 0
  }

  replaceRoleAssignments(replacement: RolePermissionReplacement) {
    const { role, permissionIds, assignedBy, logEntry } = replacement
    return this.inTransaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { role } })

      if (permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({ role, permissionId, assignedBy })),
        })
      }

      await tx.permissionActionLog.create({ data: logEntry })
    })
  }

  async recordAction(entry: PermissionActionEntry) {
    await this.prisma.permissionActionLog.create({ data: entry })
  }
}
