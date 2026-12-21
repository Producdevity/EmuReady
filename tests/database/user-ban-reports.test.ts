import { afterAll, describe, expect, it } from 'vitest'
import { UserBansRepository } from '@/server/repositories/user-bans.repository'
import { ReportReason } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('user-ban-reports')
const { db } = fixtures

afterAll(fixtures.cleanup)

describe('UserBansRepository.authorReports', () => {
  it('returns the newest handheld and PC reports against the author only', async () => {
    const catalog = await fixtures.createReportCatalog()
    const game = await fixtures.createGame()
    const device = await fixtures.createDevice()
    const cpu = await fixtures.createCpu()
    const author = await fixtures.createUser()
    const otherAuthor = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const reviewer = await fixtures.createUser()
    const older = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: author.id },
    )
    const newer = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: author.id },
    )
    const unrelated = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: otherAuthor.id },
    )
    const pcListing = await fixtures.createPcListing(
      catalog,
      { gameId: game.id, cpuId: cpu.id },
      { authorId: author.id },
    )
    const report = { reportedById: reporter.id, reason: ReportReason.SPAM }
    await db.listingReport.create({
      data: {
        ...report,
        listingId: older.id,
        createdAt: new Date('2026-01-01'),
        reviewedById: reviewer.id,
      },
    })
    await db.listingReport.create({
      data: { ...report, listingId: newer.id, createdAt: new Date('2026-02-01') },
    })
    await db.listingReport.create({ data: { ...report, listingId: unrelated.id } })
    await db.pcListingReport.create({ data: { ...report, pcListingId: pcListing.id } })

    const result = await new UserBansRepository(db).authorReports(author.id)

    expect(result.listingReports.map((row) => row.listingId)).toEqual([newer.id, older.id])
    expect(result.listingReports[1]).toMatchObject({
      reportedBy: { id: reporter.id },
      reviewedBy: { id: reviewer.id },
      listing: { id: older.id, game: { id: game.id, title: game.title } },
    })
    expect(result.listingReports[0].reviewedBy).toBeNull()
    expect(result.pcListingReports).toHaveLength(1)
    expect(result.pcListingReports[0]).toMatchObject({
      pcListingId: pcListing.id,
      pcListing: { id: pcListing.id, game: { id: game.id, title: game.title } },
    })
  })

  it('returns nothing for an author without reports', async () => {
    const author = await fixtures.createUser()

    expect(await new UserBansRepository(db).authorReports(author.id)).toEqual({
      listingReports: [],
      pcListingReports: [],
    })
  })
})
