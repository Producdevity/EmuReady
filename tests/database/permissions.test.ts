import { afterAll, describe, expect, it } from 'vitest'
import { createPermissionLogService } from '@/features/permissions/server/permission-log.service'
import { createPermissionService } from '@/features/permissions/server/permission.service'
import { PermissionActionType, PermissionCategory, Role, type Prisma } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('permissions')
const { db, prefix } = fixtures
const permissions = createPermissionService(db)
const logs = createPermissionLogService(db)

class Rollback extends Error {}

// Role-wide writes would change real role permissions, so they run in a transaction that is undone.
async function rolledBack(work: (tx: Prisma.TransactionClient) => Promise<void>) {
  await db
    .$transaction(async (tx) => {
      await work(tx)
      throw new Rollback()
    })
    .catch((error: unknown) => {
      if (!(error instanceof Rollback)) throw error
    })
}

let sequence = 0
function createPermission(
  data: Partial<Prisma.PermissionUncheckedCreateInput> & { label?: string } = {},
) {
  sequence += 1
  return db.permission.create({
    data: {
      key: `${prefix}-key-${sequence}`,
      label: `${prefix}-label-${sequence}`,
      category: PermissionCategory.CONTENT,
      ...data,
    },
  })
}

afterAll(async () => {
  await db.permission.deleteMany({ where: { key: { startsWith: prefix } } })
  await fixtures.cleanup()
})

describe('permission list', () => {
  it('searches, filters by category and system flag, orders and counts assigned roles', async () => {
    const alpha = await createPermission({
      label: `${prefix}-Alpha`,
      description: 'needle',
      category: PermissionCategory.MODERATION,
    })
    const beta = await createPermission({
      label: `${prefix}-Beta`,
      category: PermissionCategory.SYSTEM,
      isSystem: true,
    })
    await db.rolePermission.createMany({
      data: [
        { role: Role.ADMIN, permissionId: alpha.id },
        { role: Role.MODERATOR, permissionId: alpha.id },
      ],
    })

    const all = await permissions.list({ search: prefix, page: 1, limit: 50 })
    const byDescription = await permissions.list({ search: 'NEEDLE', page: 1, limit: 50 })
    const moderation = await permissions.list({
      search: prefix,
      category: PermissionCategory.MODERATION,
      page: 1,
      limit: 50,
    })
    const systemOnly = await permissions.list({
      search: prefix,
      includeSystemOnly: true,
      page: 1,
      limit: 50,
    })
    const descending = await permissions.list({
      search: prefix,
      sortDirection: 'desc',
      page: 2,
      limit: 1,
    })

    expect(all.permissions.map((permission) => permission.id)).toEqual([alpha.id, beta.id])
    expect(all.pagination).toMatchObject({ total: 2, page: 1, limit: 50, pages: 1 })
    expect(all.permissions[0]).toMatchObject({ roleCount: 2 })
    expect([...all.permissions[0].assignedRoles].sort()).toEqual([Role.ADMIN, Role.MODERATOR])
    expect(byDescription.permissions.map((permission) => permission.id)).toContain(alpha.id)
    expect(moderation.permissions.map((permission) => permission.id)).toEqual([alpha.id])
    expect(systemOnly.permissions.map((permission) => permission.id)).toEqual([beta.id])
    expect(descending.permissions.map((permission) => permission.id)).toEqual([alpha.id])
    expect(descending.pagination).toMatchObject({ total: 2, page: 2, pages: 2 })
  })

  it('returns the assigner and assignment date in the detail', async () => {
    const assigner = await fixtures.createUser()
    const permission = await createPermission()
    await db.rolePermission.create({
      data: { role: Role.DEVELOPER, permissionId: permission.id, assignedBy: assigner.id },
    })

    const detail = await permissions.byId(permission.id)

    expect(detail.assignedRoles).toEqual([
      {
        role: Role.DEVELOPER,
        assignedAt: expect.any(Date),
        assignedByUser: { id: assigner.id, name: assigner.name, email: assigner.email },
      },
    ])
    await expect(permissions.byId(crypto.randomUUID())).rejects.toThrow('Permission not found')
  })
})

describe('permission writes', () => {
  it('creates, updates and deletes a permission with a log entry for each step', async () => {
    const actor = await fixtures.createUser()
    const key = `${prefix}-lifecycle`

    const created = await permissions.create(actor.id, {
      key,
      label: 'Lifecycle',
      category: PermissionCategory.CONTENT,
      isSystem: false,
    })
    await expect(
      permissions.create(actor.id, {
        key,
        label: 'Again',
        category: PermissionCategory.CONTENT,
        isSystem: false,
      }),
    ).rejects.toThrow()
    const updated = await permissions.update(actor.id, { id: created.id, label: 'Renamed' })
    const deleted = await permissions.delete(actor.id, created.id)

    expect(updated).toMatchObject({ key, label: 'Renamed' })
    expect(deleted).toEqual({ success: true })
    expect(await db.permission.findUnique({ where: { id: created.id } })).toBeNull()
    const entries = await db.permissionActionLog.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'asc' },
    })
    expect(entries.map((entry) => entry.action)).toEqual([
      PermissionActionType.PERMISSION_CREATED,
      PermissionActionType.PERMISSION_UPDATED,
      PermissionActionType.PERMISSION_DELETED,
    ])
    expect(entries[0].metadata).toEqual({ permissionKey: key, permissionLabel: 'Lifecycle' })
    expect(entries[1].metadata).toMatchObject({
      oldValues: { label: 'Lifecycle' },
      newValues: { label: 'Renamed' },
    })
    expect(entries[2]).toMatchObject({
      permissionId: null,
      metadata: { deletedPermission: { id: created.id } },
    })
  })

  it('refuses to delete system or assigned permissions and unknown ids', async () => {
    const actor = await fixtures.createUser()
    const system = await createPermission({ isSystem: true })
    const assigned = await createPermission()
    await db.rolePermission.create({ data: { role: Role.USER, permissionId: assigned.id } })

    await expect(permissions.delete(actor.id, system.id)).rejects.toThrow(
      'System permissions cannot be deleted',
    )
    await expect(permissions.delete(actor.id, assigned.id)).rejects.toThrow()
    await expect(permissions.delete(actor.id, crypto.randomUUID())).rejects.toThrow(
      'Permission not found',
    )
    await expect(
      permissions.update(actor.id, { id: crypto.randomUUID(), label: 'x' }),
    ).rejects.toThrow('Permission not found')
    expect(await db.permissionActionLog.count({ where: { userId: actor.id } })).toBe(0)
  })
})

describe('role assignments', () => {
  it('assigns and removes a permission for a role and logs both', async () => {
    const actor = await fixtures.createUser()
    const permission = await createPermission()
    const assignment = { role: Role.DEVELOPER, permissionId: permission.id }

    const assigned = await permissions.assignToRole(actor.id, assignment)
    await expect(permissions.assignToRole(actor.id, assignment)).rejects.toThrow(
      'Permission is already assigned to this role',
    )
    const listed = await permissions.rolePermissions({ role: Role.DEVELOPER })
    const removed = await permissions.removeFromRole(actor.id, assignment)
    await expect(permissions.removeFromRole(actor.id, assignment)).rejects.toThrow(
      'Permission assignment not found',
    )

    expect(assigned).toMatchObject({
      ...assignment,
      assignedBy: actor.id,
      permission: { id: permission.id },
    })
    expect(listed.find((item) => item.permissionId === permission.id)).toMatchObject({
      permission: { key: permission.key, isSystem: false },
      assignedByUser: { id: actor.id },
    })
    expect(removed).toEqual({ success: true })
    const entries = await db.permissionActionLog.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'asc' },
    })
    expect(entries).toMatchObject([
      {
        action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
        targetRole: Role.DEVELOPER,
        permissionId: permission.id,
        metadata: { permissionKey: permission.key },
      },
      {
        action: PermissionActionType.ROLE_PERMISSION_REMOVED,
        targetRole: Role.DEVELOPER,
        permissionId: permission.id,
        metadata: { permissionKey: permission.key },
      },
    ])
    await expect(
      permissions.assignToRole(actor.id, { role: Role.USER, permissionId: crypto.randomUUID() }),
    ).rejects.toThrow('Permission not found')
  })

  it('replaces the whole permission set of a role in one transaction with a log entry', async () => {
    const actor = await fixtures.createUser()
    const kept = await createPermission()
    const dropped = await createPermission()
    const added = await createPermission()

    await rolledBack(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { role: Role.AUTHOR } })
      await tx.rolePermission.createMany({
        data: [
          { role: Role.AUTHOR, permissionId: kept.id },
          { role: Role.AUTHOR, permissionId: dropped.id },
        ],
      })

      await createPermissionService(tx).replaceRolePermissions(actor.id, {
        role: Role.AUTHOR,
        permissionIds: [kept.id, added.id],
      })
      await expect(
        createPermissionService(tx).replaceRolePermissions(actor.id, {
          role: Role.AUTHOR,
          permissionIds: [added.id, crypto.randomUUID()],
        }),
      ).rejects.toThrow('One or more permissions not found')

      const assigned = await tx.rolePermission.findMany({ where: { role: Role.AUTHOR } })
      const entry = await tx.permissionActionLog.findFirstOrThrow({
        where: { userId: actor.id },
      })
      expect(assigned.map((item) => item.permissionId).sort()).toEqual([kept.id, added.id].sort())
      expect(assigned.every((item) => item.assignedBy === actor.id)).toBe(true)
      expect(entry).toMatchObject({
        action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
        targetRole: Role.AUTHOR,
        metadata: {
          bulkUpdate: true,
          oldPermissions: expect.arrayContaining([kept.id, dropped.id]),
          newPermissions: [kept.id, added.id],
          addedPermissions: [added.id],
          removedPermissions: [dropped.id],
        },
      })
    })
  })

  it('reports per-item results for bulk assign and remove and logs one entry each', async () => {
    const actor = await fixtures.createUser()
    const first = await createPermission()
    const second = await createPermission()
    await db.rolePermission.create({ data: { role: Role.USER, permissionId: first.id } })
    const missing = crypto.randomUUID()

    const assign = await permissions.bulkAction(actor.id, {
      action: 'assign',
      rolePermissions: [
        { role: Role.USER, permissionId: first.id },
        { role: Role.USER, permissionId: second.id },
        { role: Role.USER, permissionId: missing },
      ],
    })
    const remove = await permissions.bulkAction(actor.id, {
      action: 'remove',
      rolePermissions: [
        { role: Role.USER, permissionId: second.id },
        { role: Role.USER, permissionId: second.id },
      ],
    })

    expect(assign.results).toMatchObject([
      { permissionId: first.id, success: false, action: 'already_assigned' },
      { permissionId: second.id, success: true, action: 'assigned' },
      { permissionId: missing, success: false, error: 'operation_failed' },
    ])
    expect(assign.summary).toEqual({ total: 3, successful: 1, failed: 2 })
    expect(remove.results).toMatchObject([
      { permissionId: second.id, success: true, action: 'removed' },
      { permissionId: second.id, success: false, action: 'not_found' },
    ])
    expect(remove.summary).toEqual({ total: 2, successful: 1, failed: 1 })
    const entries = await db.permissionActionLog.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'asc' },
    })
    expect(entries).toMatchObject([
      {
        action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
        targetRole: null,
        permissionId: null,
        metadata: { bulkAction: true, action: 'assign' },
      },
      {
        action: PermissionActionType.ROLE_PERMISSION_REMOVED,
        metadata: { bulkAction: true, action: 'remove' },
      },
    ])
  })

  it('builds the matrix with a flag per role and optionally leaves out system permissions', async () => {
    const regular = await createPermission({ category: PermissionCategory.USER_MANAGEMENT })
    const system = await createPermission({
      category: PermissionCategory.USER_MANAGEMENT,
      isSystem: true,
    })
    await db.rolePermission.create({ data: { role: Role.MODERATOR, permissionId: regular.id } })

    const full = await permissions.matrix(undefined)
    const withoutSystem = await permissions.matrix({ includeSystemPermissions: false })

    const row = full.permissions.find((permission) => permission.id === regular.id)
    expect(full.roles).toEqual(Object.values(Role))
    expect(row?.roles).toEqual({
      USER: false,
      AUTHOR: false,
      DEVELOPER: false,
      MODERATOR: true,
      ADMIN: false,
      SUPER_ADMIN: false,
    })
    expect(full.categories).toContain(PermissionCategory.USER_MANAGEMENT)
    expect(full.permissions.some((permission) => permission.id === system.id)).toBe(true)
    expect(withoutSystem.permissions.some((permission) => permission.id === system.id)).toBe(false)
    expect(withoutSystem.permissions.some((permission) => permission.id === regular.id)).toBe(true)
  })
})

describe('permission logs', () => {
  async function createLogs() {
    const actor = await fixtures.createUser({ role: Role.ADMIN })
    const permission = await createPermission()
    function createLog(
      data: Pick<
        Prisma.PermissionActionLogUncheckedCreateInput,
        'action' | 'createdAt' | 'targetRole'
      >,
    ) {
      return db.permissionActionLog.create({
        data: { ...data, userId: actor.id, permissionId: permission.id, metadata: { note: 'x' } },
      })
    }
    const oldest = await createLog({
      action: PermissionActionType.PERMISSION_CREATED,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
    })
    const middle = await createLog({
      action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
      createdAt: new Date('2024-02-01T00:00:00.000Z'),
      targetRole: Role.USER,
    })
    const newest = await createLog({
      action: PermissionActionType.ROLE_PERMISSION_REMOVED,
      createdAt: new Date('2024-03-01T00:00:00.000Z'),
      targetRole: Role.USER,
    })
    return { actor, permission, oldest, middle, newest }
  }

  it('filters, sorts and paginates the log list', async () => {
    const { actor, oldest, middle, newest } = await createLogs()
    const base = { userId: actor.id, page: 1, limit: 20 }

    const all = await logs.list(base)
    const ascending = await logs.list({ ...base, sortDirection: 'asc', limit: 2, page: 2 })
    const byAction = await logs.list({
      ...base,
      action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
    })
    const byRole = await logs.list({ ...base, targetRole: Role.USER })
    const dated = await logs.list({
      ...base,
      dateFrom: '2024-01-15T00:00:00.000Z',
      dateTo: '2024-02-15T00:00:00.000Z',
    })

    expect(all.logs.map((log) => log.id)).toEqual([newest.id, middle.id, oldest.id])
    expect(all.logs[0].user).toMatchObject({ id: actor.id, role: Role.ADMIN })
    expect(all.logs[0].permission).toHaveProperty('category')
    expect(all.pagination).toMatchObject({ total: 3, pages: 1 })
    expect(ascending.logs.map((log) => log.id)).toEqual([newest.id])
    expect(ascending.pagination).toMatchObject({ total: 3, page: 2, pages: 2 })
    expect(byAction.logs.map((log) => log.id)).toEqual([middle.id])
    expect(byRole.logs.map((log) => log.id)).toEqual([newest.id, middle.id])
    expect(dated.logs.map((log) => log.id)).toEqual([middle.id])
  })

  it('reads one log, a permission timeline and a user activity feed', async () => {
    const { actor, permission, oldest, middle, newest } = await createLogs()

    const detail = await logs.byId(middle.id)
    const timeline = await logs.timeline(permission.id, 2)
    const activity = await logs.userActivity(actor.id, 50)

    expect(detail).toMatchObject({
      id: middle.id,
      user: { id: actor.id },
      permission: { id: permission.id, description: null },
    })
    await expect(logs.byId(crypto.randomUUID())).rejects.toThrow('Permission log not found')
    expect(timeline.map((log) => log.id)).toEqual([newest.id, middle.id])
    expect(timeline[0].user).toMatchObject({ id: actor.id, email: actor.email })
    expect(activity.map((log) => log.id)).toEqual([newest.id, middle.id, oldest.id])
    expect(activity[0].permission).toEqual({
      id: permission.id,
      key: permission.key,
      label: permission.label,
    })
  })

  it('exports the filtered logs as json or csv', async () => {
    const { actor, permission, oldest, newest } = await createLogs()
    const filter = { userId: actor.id, dateFrom: '2024-01-01T00:00:00.000Z' }

    const json = await logs.export({ ...filter, format: 'json' })
    const csv = await logs.export({
      ...filter,
      format: 'csv',
      action: PermissionActionType.ROLE_PERMISSION_REMOVED,
    })

    expect(json).toMatchObject({ format: 'json', totalRecords: 3 })
    expect(json.data).toEqual([
      expect.objectContaining({ id: newest.id, user: expect.objectContaining({ id: actor.id }) }),
      expect.anything(),
      expect.objectContaining({ id: oldest.id }),
    ])
    expect(csv).toMatchObject({ format: 'csv', totalRecords: 1 })
    expect(csv.data).toEqual([
      [
        '2024-03-01T00:00:00.000Z',
        PermissionActionType.ROLE_PERMISSION_REMOVED,
        actor.name,
        actor.email,
        Role.ADMIN,
        Role.USER,
        permission.key,
        permission.label,
        PermissionCategory.CONTENT,
        JSON.stringify({ note: 'x' }),
      ],
    ])
  })

  it('summarises recent activity by window, action and target role', async () => {
    const actor = await fixtures.createUser()
    const before = await logs.stats()
    await db.permissionActionLog.createMany({
      data: [
        {
          userId: actor.id,
          action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
          targetRole: Role.SUPER_ADMIN,
        },
        {
          userId: actor.id,
          action: PermissionActionType.PERMISSION_CREATED,
          createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        },
        {
          userId: actor.id,
          action: PermissionActionType.PERMISSION_DELETED,
          createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
        },
      ],
    })

    const after = await logs.stats()

    expect(after.summary.totalLogs).toBeGreaterThanOrEqual(before.summary.totalLogs + 3)
    expect(after.summary.logsLast24h).toBeGreaterThanOrEqual(before.summary.logsLast24h + 1)
    expect(after.summary.logsLast7d).toBeGreaterThanOrEqual(before.summary.logsLast7d + 2)
    expect(after.summary.logsLast30d).toBeGreaterThanOrEqual(before.summary.logsLast30d + 2)
    expect(after.summary.changeRate7d).toBe(after.summary.logsLast7d - after.summary.logsLast24h)
    expect(after.actionBreakdown).toContainEqual({
      action: PermissionActionType.ROLE_PERMISSION_ASSIGNED,
      count: expect.any(Number),
    })
    expect(after.roleBreakdown).toContainEqual({
      role: Role.SUPER_ADMIN,
      count: expect.any(Number),
    })
    expect(after.recentActivity.length).toBeLessThanOrEqual(10)
  })
})
