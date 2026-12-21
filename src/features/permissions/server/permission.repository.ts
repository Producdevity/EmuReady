import {
  PrismaWriteRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type ResolvedPagination } from '@/server/utils/pagination'
import { type PermissionActionType, type Prisma, type Role, type RolePermission } from '@orm/client'
import {
  translatePermissionWriteError,
  type PermissionWriteContext,
} from './persistence/permission.errors'
import {
  PERMISSION_DETAIL_INCLUDE,
  PERMISSION_KEY_SELECT,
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
  type PermissionSortField,
} from './persistence/permission.prisma'

export interface PermissionListQuery {
  filter: PermissionListFilter
  sortField: PermissionSortField
  sortDirection: Prisma.SortOrder
  pagination: ResolvedPagination
}

export interface PermissionActionEntry {
  userId: string
  action: PermissionActionType
  targetRole?: Role
  permissionId?: string
  metadata: Prisma.InputJsonValue
}

export type RoleAssignment = Pick<RolePermission, 'role' | 'permissionId'>

export interface RoleAssignmentChange {
  role: Role
  addedIds: string[]
  removedIds: string[]
  assignedBy: string
}

export class PermissionRepository extends PrismaWriteRepository<PermissionWriteContext> {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  protected translateWriteError(error: unknown, context: PermissionWriteContext): never {
    return translatePermissionWriteError(error, context)
  }

  transaction<T>(operation: (repository: PermissionRepository) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(new PermissionRepository(tx)))
  }

  async list(query: PermissionListQuery) {
    const where = permissionListWhere(query.filter)
    const [permissions, total] = await Promise.all([
      this.prisma.permission.findMany({
        where,
        orderBy: permissionListOrderBy(query.sortField, query.sortDirection),
        skip: query.pagination.skip,
        take: query.pagination.take,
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

  findKeysByIds(ids: string[]) {
    return this.prisma.permission.findMany({
      where: { id: { in: ids } },
      select: PERMISSION_KEY_SELECT,
    })
  }

  create(data: Prisma.PermissionUncheckedCreateInput) {
    return this.executeWrite(() => this.prisma.permission.create({ data }), {
      action: 'create',
      key: data.key,
    })
  }

  update(id: string, data: Prisma.PermissionUncheckedUpdateInput) {
    return this.executeWrite(() => this.prisma.permission.update({ where: { id }, data }), {
      action: 'update',
    })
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
    return this.executeWrite(
      () =>
        this.prisma.rolePermission.create({
          data: { ...assignment, assignedBy },
          include: ROLE_PERMISSION_WITH_PERMISSION_INCLUDE,
        }),
      { action: 'assign' },
    )
  }

  async deleteAssignment(assignment: RoleAssignment) {
    await this.executeWrite(
      () => this.prisma.rolePermission.delete({ where: { role_permissionId: assignment } }),
      { action: 'remove' },
    )
  }

  async changeRoleAssignments(change: RoleAssignmentChange) {
    const { role, addedIds, removedIds, assignedBy } = change
    await this.prisma.rolePermission.deleteMany({
      where: { role, permissionId: { in: removedIds } },
    })
    await this.executeWrite(
      () =>
        this.prisma.rolePermission.createMany({
          data: addedIds.map((permissionId) => ({ role, permissionId, assignedBy })),
        }),
      { action: 'assign' },
    )
  }

  async recordAction(entry: PermissionActionEntry) {
    await this.prisma.permissionActionLog.create({ data: entry })
  }
}
