import { afterAll, describe, expect, it } from 'vitest'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'
import { EntitlementSource, EntitlementStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('play-claim')
const { db, prefix } = fixtures
const repository = new EntitlementsRepository(db)

afterAll(fixtures.cleanup)

function playEntitlements(orderId: string) {
  return db.entitlement.findMany({
    where: { source: EntitlementSource.PLAY, referenceId: orderId },
    select: { userId: true, status: true },
  })
}

describe('claiming a Google Play order', () => {
  it('grants the buyer one entitlement, however often they claim', async () => {
    const buyer = await fixtures.createUser()
    const orderId = `${prefix}-repeat`

    await repository.claimPlayOrder(buyer.id, orderId)
    await repository.claimPlayOrder(buyer.id, orderId)

    expect(await playEntitlements(orderId)).toEqual([
      { userId: buyer.id, status: EntitlementStatus.ACTIVE },
    ])
  })

  it('refuses an order another account already claimed, even after a revoke', async () => {
    const buyer = await fixtures.createUser()
    const other = await fixtures.createUser()
    const orderId = `${prefix}-taken`
    const claim = await repository.claimPlayOrder(buyer.id, orderId)
    await repository.revoke(claim.id, { requestingUserRole: Role.ADMIN })

    await expect(repository.claimPlayOrder(other.id, orderId)).rejects.toThrow(
      'already linked to another account',
    )
    expect(await playEntitlements(orderId)).toEqual([
      { userId: buyer.id, status: EntitlementStatus.REVOKED },
    ])
  })

  it('does not give back access an admin revoked', async () => {
    const buyer = await fixtures.createUser()
    const orderId = `${prefix}-revoked`
    const claim = await repository.claimPlayOrder(buyer.id, orderId)
    await repository.revoke(claim.id, { requestingUserRole: Role.ADMIN })

    await expect(repository.claimPlayOrder(buyer.id, orderId)).rejects.toThrow('was revoked')
    expect(await playEntitlements(orderId)).toEqual([
      { userId: buyer.id, status: EntitlementStatus.REVOKED },
    ])
  })

  it('treats a double submit by the buyer as one claim', async () => {
    const buyer = await fixtures.createUser()
    const orderId = `${prefix}-double`

    const results = await Promise.allSettled([
      repository.claimPlayOrder(buyer.id, orderId),
      repository.claimPlayOrder(buyer.id, orderId),
    ])

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled'])
    expect(await playEntitlements(orderId)).toHaveLength(1)
  })

  it('lets only one of two accounts claiming at once win', async () => {
    const first = await fixtures.createUser()
    const second = await fixtures.createUser()
    const orderId = `${prefix}-race`

    const results = await Promise.allSettled([
      repository.claimPlayOrder(first.id, orderId),
      repository.claimPlayOrder(second.id, orderId),
    ])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.find((result) => result.status === 'rejected')?.reason).toMatchObject({
      kind: 'CONFLICT',
    })
    expect(await playEntitlements(orderId)).toHaveLength(1)
  })
})
