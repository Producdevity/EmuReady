import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  aggregateContributions,
  getTopContributorsRaw,
  getUserContributionBreakdown,
} from '@/server/services/contributors.service'
import { ApprovalStatus, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('contributors')
const { db } = fixtures

afterAll(fixtures.cleanup)

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let catalog: Catalog
let deviceId: string
let cpuId: string
let gameId: string

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
  gameId = (await fixtures.createGame()).id
})

function daysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000)
}

function handheldReport(
  user: User,
  createdAt: Date,
  status: ApprovalStatus = ApprovalStatus.APPROVED,
) {
  return fixtures.createListing(
    catalog,
    { gameId, deviceId },
    { authorId: user.id, createdAt, status },
  )
}

function pcReport(user: User, createdAt: Date, status: ApprovalStatus = ApprovalStatus.APPROVED) {
  return fixtures.createPcListing(
    catalog,
    { gameId, cpuId },
    { authorId: user.id, createdAt, status },
  )
}

describe('contribution breakdown', () => {
  it('is zero for a user without contributions', async () => {
    const user = await fixtures.createUser()
    expect(await getUserContributionBreakdown(db, user.id)).toEqual({
      listings: 0,
      pcListings: 0,
      games: 0,
      total: 0,
      lastContributionAt: null,
    })
  })

  it('counts handheld reports, PC reports and games with the latest contribution date', async () => {
    const user = await fixtures.createUser()
    const newest = daysAgo(1)
    await handheldReport(user, daysAgo(10))
    await handheldReport(user, daysAgo(5))
    await handheldReport(user, daysAgo(3), ApprovalStatus.PENDING)
    await pcReport(user, newest)
    await fixtures.createGame({ submittedBy: user.id, submittedAt: daysAgo(20) })

    expect(await getUserContributionBreakdown(db, user.id)).toEqual({
      listings: 3,
      pcListings: 1,
      games: 1,
      total: 4,
      lastContributionAt: newest,
    })
  })

  it('does not count rejected reports or rejected games', async () => {
    const user = await fixtures.createUser()
    await handheldReport(user, daysAgo(2), ApprovalStatus.REJECTED)
    await pcReport(user, daysAgo(2), ApprovalStatus.REJECTED)
    await fixtures.createGame({
      submittedBy: user.id,
      submittedAt: daysAgo(2),
      status: ApprovalStatus.REJECTED,
    })

    expect((await getUserContributionBreakdown(db, user.id)).total).toBe(0)
    expect((await getUserContributionBreakdown(db, user.id)).games).toBe(0)
  })

  it('aggregates several users and honours the start date', async () => {
    const first = await fixtures.createUser()
    const second = await fixtures.createUser()
    await handheldReport(first, daysAgo(40))
    await handheldReport(first, daysAgo(2))
    await pcReport(second, daysAgo(3))
    await fixtures.createGame({ submittedBy: second.id, submittedAt: daysAgo(60) })

    const all = await aggregateContributions(db, { userIds: [first.id, second.id] })
    expect(all[first.id]).toMatchObject({ listings: 2, pcListings: 0, total: 2 })
    expect(all[second.id]).toMatchObject({ listings: 0, pcListings: 1, games: 1, total: 1 })

    const recent = await aggregateContributions(db, {
      userIds: [first.id, second.id],
      startDate: daysAgo(7),
    })
    expect(recent[first.id]).toMatchObject({ listings: 1, total: 1 })
    expect(recent[second.id]).toMatchObject({ pcListings: 1, games: 0 })
  })
})

describe('top contributors', () => {
  it('ranks by reports, then by the most recent contribution, and leaves out banned users', async () => {
    const leader = await fixtures.createUser()
    const recentPair = await fixtures.createUser()
    const olderPair = await fixtures.createUser()
    const banned = await fixtures.createUser()
    await Promise.all([
      handheldReport(leader, daysAgo(2)),
      handheldReport(leader, daysAgo(2)),
      handheldReport(leader, daysAgo(2)),
      handheldReport(recentPair, daysAgo(2)),
      pcReport(recentPair, daysAgo(1)),
      handheldReport(olderPair, daysAgo(4)),
      pcReport(olderPair, daysAgo(3)),
      handheldReport(banned, daysAgo(1)),
      handheldReport(banned, daysAgo(1)),
      handheldReport(banned, daysAgo(1)),
      handheldReport(banned, daysAgo(1)),
    ])
    await db.userBan.create({ data: { userId: banned.id, reason: 'test ban' } })

    const ours = new Set([leader.id, recentPair.id, olderPair.id, banned.id])
    const top = (await getTopContributorsRaw(db, 'all_time', 100_000)).filter((row) =>
      ours.has(row.userId),
    )

    expect(top.map((row) => row.userId)).toEqual([leader.id, recentPair.id, olderPair.id])
    expect(top[0].breakdown).toMatchObject({ listings: 3, pcListings: 0, total: 3 })
    expect(top[1].breakdown).toMatchObject({ listings: 1, pcListings: 1, total: 2 })
    expect(typeof top[0].breakdown.total).toBe('number')
  })

  it('limits contributions to the timeframe', async () => {
    const user = await fixtures.createUser()
    await handheldReport(user, daysAgo(40))
    await handheldReport(user, daysAgo(1))

    const find = async (timeframe: 'all_time' | 'this_month' | 'this_week') =>
      (await getTopContributorsRaw(db, timeframe, 100_000)).find((row) => row.userId === user.id)

    expect((await find('all_time'))?.breakdown.listings).toBe(2)
    expect((await find('this_week'))?.breakdown.listings).toBe(1)
  })

  it('gives anonymous reports no place in the top, even when nobody is banned', async () => {
    await handheldReport(await fixtures.createUser(), daysAgo(1))

    await fixtures.rollback(async (tx) => {
      await tx.userBan.updateMany({ where: { isActive: true }, data: { isActive: false } })
      const [leader] = await getTopContributorsRaw(tx, 'all_time', 1)
      await tx.listing.createMany({
        data: Array.from({ length: leader.breakdown.total + 1 }, () => ({
          gameId,
          deviceId,
          emulatorId: catalog.emulator.id,
          performanceId: catalog.performance.id,
          status: ApprovalStatus.APPROVED,
        })),
      })

      expect(await getTopContributorsRaw(tx, 'all_time', 1)).toEqual([leader])
    })
  })
})
