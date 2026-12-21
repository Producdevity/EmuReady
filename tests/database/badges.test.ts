import { afterAll, describe, expect, it } from 'vitest'
import { BadgeRepository } from '@/features/badges/server/badge.repository'
import { Prisma } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('badges')
const { db, prefix } = fixtures
const repository = new BadgeRepository(db)

afterAll(async () => {
  await db.badge.deleteMany({ where: { name: { startsWith: prefix } } })
  await fixtures.cleanup()
})

function createBadge(data: { label: string; description?: string; isActive?: boolean }) {
  return db.badge.create({
    data: {
      name: `${prefix}-${data.label}`,
      description: data.description,
      isActive: data.isActive ?? true,
    },
  })
}

describe('list', () => {
  const query = {
    sortField: 'name',
    sortDirection: Prisma.SortOrder.asc,
    pagination: { page: 1, skip: 0, take: 10 },
  } as const

  it('searches name and description case-insensitively and ignores blank search', async () => {
    const byName = await createBadge({ label: 'Alpha-Needle' })
    const byDescription = await createBadge({ label: 'beta', description: 'has a NEEDLE inside' })
    await createBadge({ label: 'gamma' })

    const found = await repository.list({ ...query, search: `${prefix}-alpha-needle` })
    const described = await repository.list({ ...query, search: 'a needle inside' })
    const blank = await repository.list({
      ...query,
      search: '   ',
      pagination: { page: 1, skip: 0, take: 1 },
    })

    expect(found.badges.map((badge) => badge.id)).toEqual([byName.id])
    expect(found.total).toBe(1)
    expect(described.badges.map((badge) => badge.id)).toContain(byDescription.id)
    expect(blank.total).toBeGreaterThanOrEqual(3)
  })

  it('filters by active state and counts the filtered rows', async () => {
    const active = await createBadge({ label: 'filter-active' })
    const inactive = await createBadge({ label: 'filter-inactive', isActive: false })

    const onlyInactive = await repository.list({
      ...query,
      search: `${prefix}-filter`,
      isActive: false,
    })
    const onlyActive = await repository.list({
      ...query,
      search: `${prefix}-filter`,
      isActive: true,
    })

    expect(onlyInactive.badges.map((badge) => badge.id)).toEqual([inactive.id])
    expect(onlyInactive.total).toBe(1)
    expect(onlyActive.badges.map((badge) => badge.id)).toEqual([active.id])
  })

  it('orders, pages and reports the assignment count and creator', async () => {
    const creator = await fixtures.createUser()
    const first = await db.badge.create({
      data: { name: `${prefix}-page-a`, createdBy: creator.id },
    })
    const second = await createBadge({ label: 'page-b' })
    await createBadge({ label: 'page-c' })
    await db.userBadge.create({ data: { userId: creator.id, badgeId: first.id } })

    const descending = await repository.list({
      ...query,
      search: `${prefix}-page`,
      sortDirection: Prisma.SortOrder.desc,
      pagination: { page: 1, skip: 1, take: 2 },
    })

    expect(descending.total).toBe(3)
    expect(descending.badges.map((badge) => badge.id)).toEqual([second.id, first.id])
    expect(descending.badges[1]).toMatchObject({
      creator: { id: creator.id, name: creator.name, email: creator.email },
      _count: { userBadges: 1 },
    })
  })
})

describe('assignments', () => {
  it('lists only active badges of a user, newest assignment first', async () => {
    const user = await fixtures.createUser()
    const assigner = await fixtures.createUser()
    const older = await createBadge({ label: 'older' })
    const newer = await createBadge({ label: 'newer' })
    const hidden = await createBadge({ label: 'hidden', isActive: false })
    await db.userBadge.create({
      data: {
        userId: user.id,
        badgeId: older.id,
        assignedAt: new Date('2026-01-01'),
        assignedBy: assigner.id,
      },
    })
    await db.userBadge.create({
      data: { userId: user.id, badgeId: newer.id, assignedAt: new Date('2026-02-01') },
    })
    await db.userBadge.create({ data: { userId: user.id, badgeId: hidden.id } })

    const badges = await repository.listActiveForUser(user.id)

    expect(badges.map((row) => row.badgeId)).toEqual([newer.id, older.id])
    expect(badges[1].assignedByUser).toEqual({ id: assigner.id, name: assigner.name })
  })

  it('returns the detail with its assignments newest first', async () => {
    const badge = await createBadge({ label: 'detail' })
    const first = await fixtures.createUser()
    const second = await fixtures.createUser()
    await db.userBadge.create({
      data: { userId: first.id, badgeId: badge.id, assignedAt: new Date('2026-01-01') },
    })
    await db.userBadge.create({
      data: { userId: second.id, badgeId: badge.id, assignedAt: new Date('2026-02-01') },
    })

    const detail = await repository.findDetail(badge.id)

    expect(detail?.userBadges.map((row) => row.userId)).toEqual([second.id, first.id])
    expect(detail?._count.userBadges).toBe(2)
    expect(await repository.findDetail(crypto.randomUUID())).toBeNull()
  })

  it('assigns and removes in bulk and reports who already has the badge', async () => {
    const badge = await createBadge({ label: 'bulk' })
    const [one, two, three] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const userIds = [one.id, two.id, three.id]
    await db.userBadge.create({ data: { userId: one.id, badgeId: badge.id } })

    expect(await repository.countUsers([...userIds, crypto.randomUUID()])).toBe(3)
    expect(await repository.assignedUserIds(userIds, badge.id)).toEqual([one.id])
    expect(
      await repository.assignMany(
        [two.id, three.id].map((userId) => ({ userId, badgeId: badge.id })),
      ),
    ).toBe(2)
    expect(await repository.removeMany([one.id, two.id], badge.id)).toBe(2)
    expect(await repository.assignedUserIds(userIds, badge.id)).toEqual([three.id])
  })

  it('reports the assignment count that blocks deleting a badge', async () => {
    const badge = await createBadge({ label: 'usage' })
    const user = await fixtures.createUser()
    await db.userBadge.create({ data: { userId: user.id, badgeId: badge.id } })

    expect(await repository.findForDelete(badge.id)).toEqual({
      id: badge.id,
      _count: { userBadges: 1 },
    })
    expect(await repository.findAssignment(user.id, badge.id)).not.toBeNull()
    expect(await repository.findAssignment(user.id, crypto.randomUUID())).toBeNull()
  })
})
