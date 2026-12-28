import { afterAll, describe, expect, it } from 'vitest'
import { TRUST_CONFIG, TRUST_LEVELS } from '@/lib/trust/config'
import { canUserAutoApprove, TrustService } from '@/lib/trust/service'
import { TrustAction } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('trust-service')
const { db } = fixtures
const service = new TrustService(db)
const MISSING_ID = '00000000-0000-4000-8000-00000000dead'

afterAll(fixtures.cleanup)

async function trustOf(userId: string) {
  const { trustScore } = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { trustScore: true },
  })
  const history = await db.trustActionLog.findMany({
    where: { userId },
    select: { action: true, weight: true, metadata: true },
  })
  return { trustScore, history }
}

describe('automatic approval', () => {
  const level = TRUST_LEVELS.find(({ name }) => name === TRUST_CONFIG.AUTO_APPROVAL_MIN_LEVEL)
  const minScore = level?.minScore ?? Number.NaN

  it.each([
    { score: minScore, allowed: true },
    { score: minScore - 1, allowed: false },
  ])('is $allowed at a score of $score', async ({ score, allowed }) => {
    const user = await fixtures.createUser()
    await db.user.update({ where: { id: user.id }, data: { trustScore: score } })

    await expect(canUserAutoApprove(user.id, db)).resolves.toBe(allowed)
  })

  it('is refused for a user who does not exist', async () => {
    await expect(canUserAutoApprove(MISSING_ID, db)).resolves.toBe(false)
  })
})

describe('manual adjustments', () => {
  it('may take the score below zero and record who did it and why', async () => {
    const [user, admin] = await Promise.all([fixtures.createUser(), fixtures.createUser()])

    await service.applyManualAdjustment({
      userId: user.id,
      adjustment: -50,
      reason: 'Vote nullification',
      adminUserId: admin.id,
    })

    await expect(trustOf(user.id)).resolves.toEqual({
      trustScore: -50,
      history: [
        {
          action: TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
          weight: -50,
          metadata: {
            reason: 'Vote nullification',
            adminUserId: admin.id,
            adminName: admin.name,
            adjustment: -50,
          },
        },
      ],
    })
  })

  it('refuses an adjustment of zero or for a user who does not exist', async () => {
    const user = await fixtures.createUser()
    const adjust = (userId: string, adjustment: number) =>
      service.applyManualAdjustment({ userId, adjustment, reason: 'Test', adminUserId: user.id })

    await expect(adjust(user.id, 0)).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
    await expect(adjust(MISSING_ID, 5)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    await expect(trustOf(user.id)).resolves.toEqual({ trustScore: 0, history: [] })
  })

  it('names the administrator by email when they have no name', async () => {
    const [user, admin] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    await db.user.update({ where: { id: admin.id }, data: { name: null } })

    await service.applyManualAdjustment({
      userId: user.id,
      adjustment: 5,
      reason: 'Test',
      adminUserId: admin.id,
    })

    const { history } = await trustOf(user.id)
    expect(history).toMatchObject([
      { action: TrustAction.ADMIN_ADJUSTMENT_POSITIVE, metadata: { adminName: admin.email } },
    ])
  })

  it('adjusts several users at once, skipping zeroes and users who do not exist', async () => {
    const [raised, lowered, unchanged, admin] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])

    await expect(
      service.applyBulkManualAdjustments({
        adjustments: new Map([
          [raised.id, 10],
          [lowered.id, -5],
          [unchanged.id, 0],
          [MISSING_ID, 5],
        ]),
        reason: 'Correction',
        adminUserId: admin.id,
      }),
    ).resolves.toBe(2)

    await expect(trustOf(raised.id)).resolves.toMatchObject({
      trustScore: 10,
      history: [{ action: TrustAction.ADMIN_ADJUSTMENT_POSITIVE, weight: 10 }],
    })
    await expect(trustOf(lowered.id)).resolves.toMatchObject({
      trustScore: -5,
      history: [
        {
          action: TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
          weight: -5,
          metadata: { reason: 'Correction', adminName: admin.name, adjustment: -5 },
        },
      ],
    })
    await expect(trustOf(unchanged.id)).resolves.toEqual({ trustScore: 0, history: [] })
  })
})

describe('trust actions', () => {
  it('records nothing when an action that carries no weight is reversed', async () => {
    const user = await fixtures.createUser()

    await service.reverseLogAction({
      userId: user.id,
      originalAction: TrustAction.ADMIN_ADJUSTMENT_POSITIVE,
    })

    await expect(trustOf(user.id)).resolves.toEqual({ trustScore: 0, history: [] })
  })

  it('reports a user who does not exist', async () => {
    await expect(
      service.logAction({ userId: MISSING_ID, action: TrustAction.UPVOTE }),
    ).rejects.toThrow(`User with ID ${MISSING_ID}`)
  })

  it('is undone with the transaction it runs in', async () => {
    const user = await fixtures.createUser()

    await fixtures.rollback(async (tx) => {
      await TrustService.inTransaction(tx).logAction({
        userId: user.id,
        action: TrustAction.UPVOTE,
      })
    })

    await expect(trustOf(user.id)).resolves.toEqual({ trustScore: 0, history: [] })
  })

  it('keeps every change when several land at the same time', async () => {
    const [user, admin] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const manual = { reason: 'Correction', adminUserId: admin.id }

    await Promise.all([
      service.logAction({ userId: user.id, action: TrustAction.LISTING_APPROVED }),
      service.logAction({ userId: user.id, action: TrustAction.UPVOTE }),
      service.reverseLogAction({ userId: user.id, originalAction: TrustAction.UPVOTE }),
      service.applyManualAdjustment({ userId: user.id, adjustment: -10, ...manual }),
      service.applyBulkManualAdjustments({ adjustments: new Map([[user.id, 20]]), ...manual }),
    ])

    const { trustScore, history } = await trustOf(user.id)
    expect(trustScore).toBe(16)
    expect(history).toHaveLength(5)
  })
})
