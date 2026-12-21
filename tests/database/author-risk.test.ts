import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getActiveAuthorBansForReviewRisk } from '@/features/reports/server/review-risk.service'
import { RISK_SIGNAL_TYPES } from '@/schemas/authorRisk'
import { computeAuthorRiskProfiles } from '@/server/services/author-risk.service'
import { ApprovalStatus, ReportReason, ReportStatus, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('author-risk')
const { db } = fixtures

afterAll(fixtures.cleanup)

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>
interface Target {
  gameId: string
  deviceId: string
  cpuId: string
}

let catalog: Catalog
let target: Target

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  target = {
    gameId: (await fixtures.createGame()).id,
    deviceId: (await fixtures.createDevice()).id,
    cpuId: (await fixtures.createCpu()).id,
  }
})

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3_600_000)
}

async function createHandheldReports(authorId: string, count: number, status: ApprovalStatus) {
  const rows = Array.from({ length: count }, () => ({
    gameId: target.gameId,
    deviceId: target.deviceId,
    emulatorId: catalog.emulator.id,
    performanceId: catalog.performance.id,
    authorId,
    status,
  }))
  await db.listing.createMany({ data: rows })
  return db.listing.findMany({ where: { authorId }, orderBy: { createdAt: 'asc' }, take: count })
}

function createPcReport(authorId: string, status: ApprovalStatus) {
  return fixtures.createPcListing(
    catalog,
    { gameId: target.gameId, cpuId: target.cpuId },
    { authorId, status },
  )
}

async function reportAuthor(
  authorId: string,
  count: number,
  status: ReportStatus = ReportStatus.PENDING,
) {
  const reporter = await fixtures.createUser()
  const listings = await createHandheldReports(authorId, count, ApprovalStatus.APPROVED)
  await db.listingReport.createMany({
    data: listings.map((listing) => ({
      listingId: listing.id,
      reportedById: reporter.id,
      reason: ReportReason.SPAM,
      status,
    })),
  })
}

async function castVotes(voter: User, votes: { up: number; down: number; createdAt?: Date }) {
  const author = await fixtures.createUser()
  const listings = await createHandheldReports(
    author.id,
    votes.up + votes.down,
    ApprovalStatus.APPROVED,
  )
  await db.vote.createMany({
    data: listings.map((listing, index) => ({
      userId: voter.id,
      listingId: listing.id,
      value: index < votes.up,
      ...(votes.createdAt ? { createdAt: votes.createdAt } : {}),
    })),
  })
}

async function profileOf(user: User, bans: { reason: string }[] = []) {
  const profiles = await computeAuthorRiskProfiles(
    db,
    [user.id],
    bans.length > 0 ? new Map([[user.id, bans]]) : new Map(),
  )
  const profile = profiles.get(user.id)
  if (!profile) throw new Error('No profile computed')
  return profile
}

// An approved report keeps the author from counting as new.
async function createEstablishedUser() {
  const user = await fixtures.createUser()
  await createHandheldReports(user.id, 1, ApprovalStatus.APPROVED)
  return user
}

function signal(profile: Awaited<ReturnType<typeof profileOf>>, type: string, label?: string) {
  return profile.signals.find((s) => s.type === type && (!label || s.label === label))
}

describe('getActiveAuthorBansForReviewRisk', () => {
  it('returns bans that still apply, not expired or lifted ones', async () => {
    const user = await fixtures.createUser()
    await db.userBan.createMany({
      data: [
        { userId: user.id, reason: 'expired', expiresAt: hoursAgo(1) },
        { userId: user.id, reason: 'lifted', isActive: false },
      ],
    })
    expect(await getActiveAuthorBansForReviewRisk(db, user.id)).toEqual([])

    await db.userBan.create({
      data: { userId: user.id, reason: 'temporary', expiresAt: hoursAgo(-1) },
    })
    expect(await getActiveAuthorBansForReviewRisk(db, user.id)).toEqual([{ reason: 'temporary' }])
  })
})

describe('computeAuthorRiskProfiles', () => {
  it('returns an empty map for an empty author list', async () => {
    expect((await computeAuthorRiskProfiles(db, [], new Map())).size).toBe(0)
  })

  it('flags an author without approved reports as new', async () => {
    const profile = await profileOf(await fixtures.createUser())
    expect(profile.signals.map((s) => s.type)).toEqual([RISK_SIGNAL_TYPES.NEW_AUTHOR])
    expect(profile.highestSeverity).toBe('low')
  })

  it('has no signals for an established author without risk factors', async () => {
    const profile = await profileOf(await createEstablishedUser())
    expect(profile.signals).toEqual([])
    expect(profile.highestSeverity).toBeNull()
  })

  it('does not count a pending report as approved', async () => {
    const user = await fixtures.createUser()
    await createHandheldReports(user.id, 1, ApprovalStatus.PENDING)
    expect(signal(await profileOf(user), RISK_SIGNAL_TYPES.NEW_AUTHOR)).toBeDefined()
  })

  it('treats an approved PC report as an approved contribution', async () => {
    const user = await fixtures.createUser()
    await createPcReport(user.id, ApprovalStatus.APPROVED)
    expect(signal(await profileOf(user), RISK_SIGNAL_TYPES.NEW_AUTHOR)).toBeUndefined()
  })

  it('flags an active ban as high severity with its reason', async () => {
    const profile = await profileOf(await createEstablishedUser(), [{ reason: 'spam content' }])
    const ban = signal(profile, RISK_SIGNAL_TYPES.ACTIVE_BAN)
    expect(ban?.severity).toBe('high')
    expect(ban?.description).toContain('spam content')
    expect(profile.highestSeverity).toBe('high')
  })

  it('truncates a long ban reason', async () => {
    const profile = await profileOf(await createEstablishedUser(), [{ reason: 'x'.repeat(200) }])
    expect(signal(profile, RISK_SIGNAL_TYPES.ACTIVE_BAN)?.description).toBe(
      `Banned for: ${'x'.repeat(80)}...`,
    )
  })

  describe('active abuse reports', () => {
    it.each([
      [1, 'low'],
      [3, 'medium'],
      [4, 'medium'],
      [6, 'high'],
    ])('rates %i active reports as %s', async (count, severity) => {
      const user = await fixtures.createUser()
      await reportAuthor(user.id, count)
      expect(signal(await profileOf(user), RISK_SIGNAL_TYPES.ACTIVE_REPORTS)?.severity).toBe(
        severity,
      )
    })

    it('counts reports under review and on PC reports, but not resolved ones', async () => {
      const user = await fixtures.createUser()
      const reporter = await fixtures.createUser()
      await reportAuthor(user.id, 1, ReportStatus.UNDER_REVIEW)
      await reportAuthor(user.id, 1, ReportStatus.RESOLVED)
      const pc = await createPcReport(user.id, ApprovalStatus.APPROVED)
      await db.pcListingReport.create({
        data: { pcListingId: pc.id, reportedById: reporter.id, reason: ReportReason.SPAM },
      })
      expect(signal(await profileOf(user), RISK_SIGNAL_TYPES.ACTIVE_REPORTS)?.description).toMatch(
        /^2 active/,
      )
    })
  })

  describe('voting behaviour', () => {
    it('does not flag an ordinary mix of votes', async () => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: 6, down: 6, createdAt: hoursAgo(72) })
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)).toBeUndefined()
    })

    it('rates a downvote ratio above 90% as medium', async () => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: 1, down: 10, createdAt: hoursAgo(72) })
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)?.severity).toBe(
        'medium',
      )
    })

    it('rates a downvote ratio of exactly 90% as unremarkable', async () => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: 1, down: 9, createdAt: hoursAgo(72) })
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)).toBeUndefined()
    })

    it('rates a downvote ratio above 95% as high', async () => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: 1, down: 29, createdAt: hoursAgo(72) })
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)?.severity).toBe(
        'high',
      )
    })

    it('ignores the ratio for five votes or fewer', async () => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: 0, down: 5, createdAt: hoursAgo(72) })
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)).toBeUndefined()
    })

    it.each([
      [31, 'medium'],
      [51, 'high'],
    ])('rates %i votes in 24 hours as %s volume', async (count, severity) => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: count, down: 0 })
      expect(
        signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING, 'High Vote Volume')
          ?.severity,
      ).toBe(severity)
    })

    it('does not count older votes as volume', async () => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: 60, down: 0, createdAt: hoursAgo(48) })
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)).toBeUndefined()
    })

    it('leaves out nullified votes', async () => {
      const voter = await createEstablishedUser()
      await castVotes(voter, { up: 0, down: 30, createdAt: hoursAgo(72) })
      await db.vote.updateMany({ where: { userId: voter.id }, data: { nullifiedAt: new Date() } })
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)).toBeUndefined()
    })

    it('adds PC votes to the totals', async () => {
      const voter = await createEstablishedUser()
      const author = await fixtures.createUser()
      await castVotes(voter, { up: 0, down: 3, createdAt: hoursAgo(72) })
      for (let index = 0; index < 3; index += 1) {
        const pc = await createPcReport(author.id, ApprovalStatus.APPROVED)
        await db.pcListingVote.create({
          data: { userId: voter.id, pcListingId: pc.id, value: false, createdAt: hoursAgo(72) },
        })
      }
      expect(signal(await profileOf(voter), RISK_SIGNAL_TYPES.SUSPICIOUS_VOTING)?.description).toBe(
        '100% downvote rate (6 total votes)',
      )
    })
  })

  describe('trust score', () => {
    it.each([
      [-5, 'low'],
      [-30, 'medium'],
      [-75, 'high'],
    ])('rates a trust score of %i as %s', async (trustScore, severity) => {
      const user = await createEstablishedUser()
      await db.user.update({ where: { id: user.id }, data: { trustScore } })
      const flagged = signal(await profileOf(user), RISK_SIGNAL_TYPES.NEGATIVE_TRUST_SCORE)
      expect(flagged?.severity).toBe(severity)
      expect(flagged?.description).toContain(String(trustScore))
    })

    it.each([0, 50])('does not flag a trust score of %i', async (trustScore) => {
      const user = await createEstablishedUser()
      await db.user.update({ where: { id: user.id }, data: { trustScore } })
      expect(signal(await profileOf(user), RISK_SIGNAL_TYPES.NEGATIVE_TRUST_SCORE)).toBeUndefined()
    })
  })

  describe('previous rejections', () => {
    async function rejectReports(user: User, handheld: number, pc: number) {
      await createHandheldReports(user.id, handheld, ApprovalStatus.REJECTED)
      for (let index = 0; index < pc; index += 1) {
        await createPcReport(user.id, ApprovalStatus.REJECTED)
      }
    }

    it.each([
      [2, 0, 'low'],
      [3, 1, 'medium'],
      [4, 3, 'high'],
    ])('rates %i handheld and %i PC rejections as %s', async (handheld, pc, severity) => {
      const user = await createEstablishedUser()
      await rejectReports(user, handheld, pc)
      expect(signal(await profileOf(user), RISK_SIGNAL_TYPES.PREVIOUSLY_REJECTED)?.severity).toBe(
        severity,
      )
    })

    it('does not flag an author without rejections', async () => {
      expect(
        signal(
          await profileOf(await createEstablishedUser()),
          RISK_SIGNAL_TYPES.PREVIOUSLY_REJECTED,
        ),
      ).toBeUndefined()
    })
  })

  it('takes the highest severity across signals', async () => {
    const user = await fixtures.createUser()
    await reportAuthor(user.id, 1)
    const profile = await profileOf(user, [{ reason: 'spam' }])
    expect(profile.signals.map((s) => [s.type, s.severity])).toEqual(
      expect.arrayContaining([
        [RISK_SIGNAL_TYPES.ACTIVE_REPORTS, 'low'],
        [RISK_SIGNAL_TYPES.ACTIVE_BAN, 'high'],
      ]),
    )
    expect(profile.highestSeverity).toBe('high')
  })

  it('computes several authors in one call and deduplicates ids', async () => {
    const reported = await fixtures.createUser()
    const banned = await fixtures.createUser()
    const clean = await createEstablishedUser()
    await reportAuthor(reported.id, 1)

    const profiles = await computeAuthorRiskProfiles(
      db,
      [reported.id, banned.id, clean.id, reported.id],
      new Map([[banned.id, [{ reason: 'abuse' }]]]),
    )

    expect(profiles.size).toBe(3)
    expect(profiles.get(reported.id)?.signals.map((s) => s.type)).toContain(
      RISK_SIGNAL_TYPES.ACTIVE_REPORTS,
    )
    expect(profiles.get(banned.id)?.highestSeverity).toBe('high')
    expect(profiles.get(clean.id)?.signals).toEqual([])
  })
})
