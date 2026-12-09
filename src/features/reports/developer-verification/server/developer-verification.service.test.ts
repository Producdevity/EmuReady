import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { type ListingType } from '@/schemas/common'
import { prisma } from '@/server/db'
import { Role, TrustAction, type Prisma } from '@orm'
import {
  DeveloperVerificationRepository,
  type DeveloperVerification,
} from './developer-verification.repository'
import { DeveloperVerificationService } from './developer-verification.service'
import { type VerificationTarget } from './persistence/developer-verification.prisma'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.mock('@/server/db', () => ({ prisma: {} }))

const trackTrustScoreChange = vi.hoisted(() => vi.fn())
vi.mock('@/server/utils/trust-score-analytics', () => ({ trackTrustScoreChange }))

const REPORT_ID = 'report-1'
const AUTHOR_ID = 'author-1'
const DEVELOPER_ID = 'developer-1'
const OTHER_DEVELOPER_ID = 'developer-2'
const MODERATOR_ID = 'moderator-1'
const EMULATOR_ID = 'emulator-1'

const trustMetadataSchema = z.object({
  verifiedBy: z.string(),
  listingId: z.string().optional(),
  pcListingId: z.string().optional(),
})

function setup(
  reportType: ListingType,
  options: { authorId?: string | null; verifiedDevelopers?: string[] } = {},
) {
  const authorId = options.authorId === undefined ? AUTHOR_ID : options.authorId
  const verifiedDevelopers = new Set(options.verifiedDevelopers ?? [DEVELOPER_ID])
  const state = {
    transactions: 0,
    inTransaction: false,
    writesOutsideTransaction: 0,
    verifications: new Map<string, DeveloperVerification>(),
    trust: [] as Prisma.TrustActionLogCreateManyInput[],
    events: [] as VerificationTarget[],
  }
  let nextId = 1
  function write() {
    if (!state.inTransaction) state.writesOutsideTransaction += 1
  }

  const repository = new DeveloperVerificationRepository(prisma)
  vi.spyOn(repository, 'transaction').mockImplementation(async (operation) => {
    state.transactions += 1
    state.inTransaction = true
    try {
      return await operation(repository)
    } finally {
      state.inTransaction = false
    }
  })
  vi.spyOn(repository, 'findReport').mockImplementation(async (_type, reportId) =>
    reportId === REPORT_ID
      ? { id: REPORT_ID, authorId, emulatorId: EMULATOR_ID, emulator: { name: 'Eden' } }
      : null,
  )
  vi.spyOn(repository, 'isVerifiedDeveloper').mockImplementation(
    async (userId, emulatorId) => emulatorId === EMULATOR_ID && verifiedDevelopers.has(userId),
  )
  vi.spyOn(repository, 'find').mockImplementation(
    async (_type, id) => state.verifications.get(id) ?? null,
  )
  vi.spyOn(repository, 'findByDeveloper').mockImplementation(
    async (target) =>
      [...state.verifications.values()].find(
        (entry) => entry.reportId === target.reportId && entry.verifiedBy === target.developerId,
      ) ?? null,
  )
  vi.spyOn(repository, 'create').mockImplementation(async (target, notes) => {
    write()
    const verification = {
      id: `verification-${nextId++}`,
      reportId: target.reportId,
      authorId,
      verifiedBy: target.developerId,
      verifiedAt: new Date('2026-12-01T00:00:00Z'),
      notes,
      developer: { id: target.developerId, name: 'Developer', profileImage: null },
    }
    state.verifications.set(verification.id, verification)
    return verification
  })
  vi.spyOn(repository, 'delete').mockImplementation(async (_type, id) => {
    write()
    state.verifications.delete(id)
  })
  vi.spyOn(repository, 'trustHistory').mockImplementation(async (userId, target) =>
    state.trust
      .filter((entry) => {
        const metadata = trustMetadataSchema.parse(entry.metadata)
        const reportId = reportType === 'handheld' ? metadata.listingId : metadata.pcListingId
        return (
          entry.userId === userId &&
          metadata.verifiedBy === target.developerId &&
          reportId === target.reportId
        )
      })
      .map((entry) => ({ action: entry.action, weight: entry.weight })),
  )
  vi.spyOn(repository, 'appendTrust').mockImplementation(async (entry) => {
    write()
    state.trust.push(entry)
    return { userId: entry.userId, action: entry.action, oldScore: 0, newScore: 0, delta: 0 }
  })
  vi.spyOn(repository, 'recordVerified').mockImplementation(async (target) => {
    write()
    state.events.push(target)
  })

  return { service: new DeveloperVerificationService(repository), state }
}

function trustTotal(entries: Prisma.TrustActionLogCreateManyInput[]) {
  return entries.reduce((total, entry) => total + entry.weight, 0)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe.each(['handheld', 'pc'] as const)('%s developer verification', (reportType) => {
  const verifyInput = { reportType, reportId: REPORT_ID, actorId: DEVELOPER_ID }

  it('creates the verification, credits the author and records the event in one transaction', async () => {
    const { service, state } = setup(reportType)

    const verification = await service.verify({ ...verifyInput, notes: 'Runs at full speed' })

    expect(verification).toMatchObject({
      reportId: REPORT_ID,
      verifiedBy: DEVELOPER_ID,
      notes: 'Runs at full speed',
    })
    expect(state.transactions).toBe(1)
    expect(state.writesOutsideTransaction).toBe(0)
    expect(state.verifications.size).toBe(1)
    expect(state.trust).toEqual([
      expect.objectContaining({
        userId: AUTHOR_ID,
        action: TrustAction.LISTING_DEVELOPER_VERIFIED,
        weight: 14,
      }),
    ])
    expect(state.events).toEqual([{ reportType, reportId: REPORT_ID, developerId: DEVELOPER_ID }])
    expect(trackTrustScoreChange).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: AUTHOR_ID,
        action: TrustAction.LISTING_DEVELOPER_VERIFIED,
      }),
    )
  })

  it('rejects a missing report', async () => {
    const { service, state } = setup(reportType)

    await expect(service.verify({ ...verifyInput, reportId: 'missing' })).rejects.toThrow(
      reportType === 'handheld' ? 'Report not found' : 'PC Report not found',
    )
    expect(state.verifications.size).toBe(0)
  })

  it('rejects a user who is not a verified developer for the emulator', async () => {
    const { service, state } = setup(reportType, { verifiedDevelopers: [] })

    await expect(service.verify(verifyInput)).rejects.toThrow(
      'You must be a verified developer for Eden',
    )
    expect(state.verifications.size).toBe(0)
    expect(state.events).toEqual([])
  })

  it('rejects verifying your own report', async () => {
    const { service, state } = setup(reportType, { authorId: DEVELOPER_ID })

    await expect(service.verify(verifyInput)).rejects.toThrow('You cannot verify your own reports')
    expect(state.verifications.size).toBe(0)
    expect(state.trust).toEqual([])
    expect(state.events).toEqual([])
  })

  it('rejects a second verification by the same developer', async () => {
    const { service, state } = setup(reportType)
    await service.verify(verifyInput)

    await expect(service.verify(verifyInput)).rejects.toThrow(
      'You have already verified this report',
    )
    expect(state.verifications.size).toBe(1)
    expect(state.trust).toHaveLength(1)
    expect(state.events).toHaveLength(1)
  })

  it('records the event again but awards trust once when the developer verifies, unverifies and verifies again', async () => {
    const { service, state } = setup(reportType)

    await service.verify(verifyInput)
    await service.unverify({ reportType, reportId: REPORT_ID, actorId: DEVELOPER_ID })
    await service.verify(verifyInput)

    expect(state.verifications.size).toBe(1)
    // The outbox dedupe key keeps the second event from notifying while the first is retained.
    expect(state.events).toEqual([state.events[0], state.events[0]])
    expect(trustTotal(state.trust)).toBe(14)
  })

  it('notifies the author for each distinct developer', async () => {
    const { service, state } = setup(reportType, {
      verifiedDevelopers: [DEVELOPER_ID, OTHER_DEVELOPER_ID],
    })

    await service.verify(verifyInput)
    await service.verify({ ...verifyInput, actorId: OTHER_DEVELOPER_ID })

    expect(state.events.map((event) => event.developerId)).toEqual([
      DEVELOPER_ID,
      OTHER_DEVELOPER_ID,
    ])
    expect(trustTotal(state.trust)).toBe(28)
  })

  it('skips trust and the event when the report has no author', async () => {
    const { service, state } = setup(reportType, { authorId: null })

    await service.verify(verifyInput)

    expect(state.verifications.size).toBe(1)
    expect(state.trust).toEqual([])
    expect(state.events).toEqual([])
  })

  it.each([
    { by: 'report', target: { reportId: REPORT_ID } },
    {
      by: 'verification id',
      target: { verificationId: 'verification-1', requestingUserRole: Role.DEVELOPER },
    },
  ])('unverifies by $by and reverses the trust credit', async ({ target }) => {
    const { service, state } = setup(reportType)
    await service.verify(verifyInput)

    const removed = await service.unverify({ reportType, actorId: DEVELOPER_ID, ...target })

    expect(removed).toMatchObject({ id: 'verification-1', reportId: REPORT_ID })
    expect(state.verifications.size).toBe(0)
    expect(state.writesOutsideTransaction).toBe(0)
    expect(state.trust.at(-1)).toMatchObject({
      userId: AUTHOR_ID,
      action: TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
      weight: -14,
    })
    expect(trustTotal(state.trust)).toBe(0)
  })

  it('does not reverse trust that was never credited', async () => {
    const { service, state } = setup(reportType)
    await service.verify(verifyInput)
    state.trust.length = 0

    await service.unverify({ reportType, reportId: REPORT_ID, actorId: DEVELOPER_ID })

    expect(state.verifications.size).toBe(0)
    expect(state.trust).toEqual([])
  })

  it('rejects removing another developer verification', async () => {
    const { service, state } = setup(reportType)
    await service.verify(verifyInput)

    await expect(
      service.unverify({
        reportType,
        verificationId: 'verification-1',
        actorId: OTHER_DEVELOPER_ID,
        requestingUserRole: Role.DEVELOPER,
      }),
    ).rejects.toThrow('You can only remove your own verifications')
    expect(state.verifications.size).toBe(1)
  })

  it('lets a moderator remove another developer verification and reverses its credit', async () => {
    const { service, state } = setup(reportType)
    await service.verify(verifyInput)

    await service.unverify({
      reportType,
      verificationId: 'verification-1',
      actorId: MODERATOR_ID,
      requestingUserRole: Role.MODERATOR,
    })

    expect(state.verifications.size).toBe(0)
    expect(trustTotal(state.trust)).toBe(0)
  })

  it('rejects removing a missing verification', async () => {
    const { service } = setup(reportType)

    await expect(
      service.unverify({ reportType, reportId: REPORT_ID, actorId: DEVELOPER_ID }),
    ).rejects.toThrow('Verification not found')
  })
})
