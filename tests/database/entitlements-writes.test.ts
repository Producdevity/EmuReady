import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { entitlementsRouter } from '@/server/api/routers/entitlements'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'
import { oauthState } from '@/server/services/oauthState.service'
import { EntitlementSource, EntitlementStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'
import type * as Patreon from '@/server/services/patreon.service'

const patreon = vi.hoisted(() => ({
  patreonExchangeCode: vi.fn(),
  patreonFetchIdentity: vi.fn(),
}))

vi.mock('@/server/services/patreon.service', async (importOriginal) => ({
  ...(await importOriginal<typeof Patreon>()),
  ...patreon,
}))

const fixtures = createRepositoryFixtures('entitlements-writes')
const { db, prefix } = fixtures
const repository = new EntitlementsRepository(db)
const admin = { requestingUserRole: Role.ADMIN }

afterAll(fixtures.cleanup)

function activeCount(referenceId: string) {
  return db.entitlement.count({ where: { referenceId, status: EntitlementStatus.ACTIVE } })
}

describe('entitlement admin writes', () => {
  it('refuses a non-admin before revealing whether an entitlement exists', async () => {
    const unknown = crypto.randomUUID()
    const moderator = { requestingUserRole: Role.MODERATOR }

    await expect(repository.revoke(unknown, moderator)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
    await expect(repository.restore(unknown, moderator)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
  })

  it('reports an unknown entitlement to an admin', async () => {
    const unknown = crypto.randomUUID()

    await expect(repository.revoke(unknown, admin)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    await expect(repository.restore(unknown, admin)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })

  it('gives a reference to one user when grants race for it', async () => {
    const users = await Promise.all([1, 2, 3, 4].map(() => fixtures.createUser()))
    const referenceId = `${prefix}-race-grant`

    const outcomes = await Promise.allSettled(
      users.map((user) => repository.grant(user.id, EntitlementSource.MANUAL, { referenceId })),
    )

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1)
    for (const outcome of outcomes.filter((entry) => entry.status === 'rejected')) {
      expect(outcome.reason).toMatchObject({ kind: 'CONFLICT' })
    }
    expect(await activeCount(referenceId)).toBe(1)
  })

  it('restores only one of several revoked entitlements that share a reference', async () => {
    const users = await Promise.all([1, 2, 3, 4].map(() => fixtures.createUser()))
    const referenceId = `${prefix}-race-restore`
    const revoked = await Promise.all(
      users.map((user) =>
        db.entitlement.create({
          data: {
            userId: user.id,
            source: EntitlementSource.MANUAL,
            referenceId,
            status: EntitlementStatus.REVOKED,
            revokedAt: new Date(),
          },
        }),
      ),
    )

    const outcomes = await Promise.allSettled(
      revoked.map((entitlement) => repository.restore(entitlement.id, admin)),
    )

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1)
    for (const outcome of outcomes.filter((entry) => entry.status === 'rejected')) {
      expect(outcome.reason).toMatchObject({ kind: 'CONFLICT' })
    }
    expect(await activeCount(referenceId)).toBe(1)
  })
})

describe('entitlement writes that keep colliding', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('ends in a conflict instead of a server error', async () => {
    const user = await fixtures.createUser()
    vi.spyOn(db, '$transaction').mockRejectedValue(
      Object.assign(new Error('write conflict'), { code: 'P2034' }),
    )

    await expect(
      repository.grant(user.id, EntitlementSource.MANUAL, { referenceId: `${prefix}-collision` }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
    await expect(repository.claimPlayOrder(user.id, `${prefix}-collision`)).rejects.toMatchObject({
      kind: 'CONFLICT',
    })
  })
})

describe('Patreon link', () => {
  beforeEach(() => {
    vi.stubEnv('INTERNAL_API_KEY', `${prefix}-state-secret`)
    patreon.patreonExchangeCode.mockResolvedValue({ access_token: 'token' })
  })

  it('refreshes the linked Patreon account of a user who already has access', async () => {
    const user = await fixtures.createUser()
    const externalId = `${prefix}-patron`
    await db.entitlement.create({ data: { userId: user.id, source: EntitlementSource.PATREON } })
    await db.externalAccount.create({
      data: { userId: user.id, provider: 'patreon', externalId, email: 'old@example.invalid' },
    })
    const identity = { data: { id: externalId, attributes: { email: 'new@example.invalid' } } }
    patreon.patreonFetchIdentity.mockResolvedValue({ identity, raw: identity })
    const state = oauthState.sign(user.id, 600, 'http://localhost/auth/patreon/callback')

    const caller = entitlementsRouter.createCaller({
      session: { user: { ...user, permissions: [], showNsfw: false } },
      prisma: db,
      headers: new Headers(),
    })

    await expect(caller.linkPatreonCallback({ code: 'code', state })).resolves.toEqual({
      ok: true,
    })

    await expect(
      db.externalAccount.findUniqueOrThrow({
        where: { provider_externalId: { provider: 'patreon', externalId } },
      }),
    ).resolves.toMatchObject({ email: 'new@example.invalid', data: identity })
    expect(
      await db.entitlement.count({ where: { userId: user.id, source: EntitlementSource.PATREON } }),
    ).toBe(1)
  })
})
