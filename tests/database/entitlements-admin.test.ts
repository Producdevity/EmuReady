import { afterAll, describe, expect, it } from 'vitest'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'
import { EntitlementSource, EntitlementStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('entitlements-admin')
const { db, prefix } = fixtures
const repository = new EntitlementsRepository(db)

afterAll(async () => {
  await db.webhookEvent.deleteMany({ where: { eventId: { startsWith: prefix } } })
  await fixtures.cleanup()
})

describe('entitlement admin queries', () => {
  it('lists a user entitlements newest first', async () => {
    const user = await fixtures.createUser()
    const older = await db.entitlement.create({
      data: {
        userId: user.id,
        source: EntitlementSource.MANUAL,
        grantedAt: new Date('2024-01-01'),
      },
    })
    const newer = await db.entitlement.create({
      data: {
        userId: user.id,
        source: EntitlementSource.PLAY,
        referenceId: `${prefix}-newer`,
        grantedAt: new Date('2025-01-01'),
      },
    })
    await db.entitlement.create({
      data: { userId: (await fixtures.createUser()).id, source: EntitlementSource.MANUAL },
    })

    const listed = await repository.listByUser(user.id)

    expect(listed.map((entitlement) => entitlement.id)).toEqual([newer.id, older.id])
  })

  it('filters, sorts and paginates the admin list with the owning user', async () => {
    const user = await fixtures.createUser({ name: `${prefix}-searchable`, role: Role.USER })
    const first = await db.entitlement.create({
      data: {
        userId: user.id,
        source: EntitlementSource.PLAY,
        referenceId: `${prefix}-a`,
        grantedAt: new Date('2024-01-01'),
      },
    })
    const second = await db.entitlement.create({
      data: {
        userId: user.id,
        source: EntitlementSource.PLAY,
        referenceId: `${prefix}-b`,
        status: EntitlementStatus.REVOKED,
        grantedAt: new Date('2025-01-01'),
      },
    })
    const query = {
      search: `${prefix}-searchable`,
      sortField: 'grantedAt',
      sortDirection: 'desc',
      page: 1,
      limit: 10,
    } as const

    const all = await repository.listForAdmin(query)
    expect(all.pagination.total).toBe(2)
    expect(all.items.map((entitlement) => entitlement.id)).toEqual([second.id, first.id])
    expect(all.items[0].user).toEqual({
      id: user.id,
      email: user.email,
      name: user.name,
      role: Role.USER,
    })

    const revoked = await repository.listForAdmin({ ...query, status: EntitlementStatus.REVOKED })
    expect(revoked.items.map((entitlement) => entitlement.id)).toEqual([second.id])

    const pageTwo = await repository.listForAdmin({ ...query, page: 2, limit: 1 })
    expect(pageTwo.pagination.total).toBe(2)
    expect(pageTwo.items.map((entitlement) => entitlement.id)).toEqual([first.id])
  })

  it('sorts the admin list by the email of the owning user', async () => {
    const name = `${prefix}-by-email`
    const later = await fixtures.createUser({ name, email: `${prefix}-z@example.invalid` })
    const earlier = await fixtures.createUser({ name, email: `${prefix}-a@example.invalid` })
    for (const user of [later, earlier]) {
      await db.entitlement.create({ data: { userId: user.id, source: EntitlementSource.PLAY } })
    }
    const query = { search: name, sortField: 'userEmail', page: 1, limit: 10 } as const

    const ascending = await repository.listForAdmin({ ...query, sortDirection: 'asc' })
    const descending = await repository.listForAdmin({ ...query, sortDirection: 'desc' })

    expect(ascending.items.map((item) => item.user.id)).toEqual([earlier.id, later.id])
    expect(descending.items.map((item) => item.user.id)).toEqual([later.id, earlier.id])
  })

  it('counts entitlements by status and source', async () => {
    const user = await fixtures.createUser()
    const before = await repository.stats()
    await db.entitlement.create({ data: { userId: user.id, source: EntitlementSource.PATREON } })
    await db.entitlement.create({
      data: {
        userId: user.id,
        source: EntitlementSource.PATREON,
        status: EntitlementStatus.REVOKED,
      },
    })

    const after = await repository.stats()

    expect(after.total - before.total).toBe(2)
    expect(after.active - before.active).toBe(1)
    expect(after.revoked - before.revoked).toBe(1)
    expect(after.sourceCounts.PATREON - (before.sourceCounts.PATREON ?? 0)).toBe(2)
  })

  it('knows whether a user has an active entitlement from a source', async () => {
    const user = await fixtures.createUser()
    await db.entitlement.create({
      data: {
        userId: user.id,
        source: EntitlementSource.PATREON,
        status: EntitlementStatus.REVOKED,
      },
    })
    await db.entitlement.create({ data: { userId: user.id, source: EntitlementSource.MANUAL } })

    expect(await repository.hasActiveFromSource(user.id, EntitlementSource.PATREON)).toBe(false)
    expect(await repository.hasActiveFromSource(user.id, EntitlementSource.MANUAL)).toBe(true)
  })

  it('links an external account once and updates it on relink', async () => {
    const user = await fixtures.createUser()
    const externalId = `${prefix}-patreon`

    await repository.upsertExternalAccount({
      userId: user.id,
      provider: 'patreon',
      externalId,
      email: 'first@example.invalid',
      data: { v: 1 },
    })
    await repository.upsertExternalAccount({
      userId: user.id,
      provider: 'patreon',
      externalId,
      email: null,
      data: { v: 2 },
    })

    const accounts = await db.externalAccount.findMany({ where: { externalId } })
    expect(accounts).toHaveLength(1)
    expect(accounts[0]).toMatchObject({
      userId: user.id,
      email: 'first@example.invalid',
      data: { v: 2 },
    })
  })

  it('records a processed webhook event', async () => {
    const eventId = `${prefix}-event`

    await repository.recordProcessedWebhookEvent({
      source: EntitlementSource.PATREON,
      eventId,
      payload: { ok: true },
    })

    expect(await db.webhookEvent.findFirst({ where: { eventId } })).toMatchObject({
      source: EntitlementSource.PATREON,
      status: 'PROCESSED',
      payload: { ok: true },
    })
  })
})
