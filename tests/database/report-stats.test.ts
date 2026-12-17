import { afterAll, describe, expect, it } from 'vitest'
import { getAuthorReportCounts } from '@/server/services/report-stats.service'
import { ReportReason, ReportStatus } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('report-stats')
const { db } = fixtures

afterAll(fixtures.cleanup)

async function setup() {
  const author = await fixtures.createUser()
  const game = await fixtures.createGame()
  const device = await fixtures.createDevice()
  const cpu = await fixtures.createCpu()
  const catalog = await fixtures.createReportCatalog()
  async function handheld() {
    return fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: author.id },
    )
  }
  async function pc() {
    return fixtures.createPcListing(
      catalog,
      { gameId: game.id, cpuId: cpu.id },
      { authorId: author.id },
    )
  }
  async function complaint(
    report: { listingId: string } | { pcListingId: string },
    status?: ReportStatus,
  ) {
    const reporter = await fixtures.createUser()
    const data = { reportedById: reporter.id, reason: ReportReason.SPAM, ...(status && { status }) }
    if ('listingId' in report) await db.listingReport.create({ data: { ...data, ...report } })
    else await db.pcListingReport.create({ data: { ...data, ...report } })
  }
  return { author, handheld, pc, complaint }
}

describe('getAuthorReportCounts', () => {
  it('returns zero for an author nobody reported', async () => {
    const { author, handheld } = await setup()
    await handheld()

    expect(await getAuthorReportCounts(db, author.id)).toEqual({
      totalReports: 0,
      reportedListingsCount: 0,
      hasReports: false,
    })
  })

  it('adds the complaints against Handheld and PC Reports', async () => {
    const { author, handheld, pc, complaint } = await setup()
    const first = await handheld()
    const second = await pc()
    await complaint({ listingId: first.id })
    await complaint({ listingId: first.id })
    await complaint({ listingId: first.id })
    await complaint({ pcListingId: second.id })
    await complaint({ pcListingId: second.id })

    expect(await getAuthorReportCounts(db, author.id)).toEqual({
      totalReports: 5,
      reportedListingsCount: 2,
      hasReports: true,
    })
  })

  it('counts complaints against PC Reports when no Handheld Report was reported', async () => {
    const { author, pc, complaint } = await setup()
    const report = await pc()
    for (let index = 0; index < 4; index += 1) await complaint({ pcListingId: report.id })

    expect(await getAuthorReportCounts(db, author.id)).toEqual({
      totalReports: 4,
      reportedListingsCount: 1,
      hasReports: true,
    })
  })

  it.each(Object.values(ReportStatus))('counts a complaint that is %s', async (status) => {
    const { author, handheld, complaint } = await setup()
    await complaint({ listingId: (await handheld()).id }, status)

    expect(await getAuthorReportCounts(db, author.id)).toMatchObject({
      totalReports: 1,
      hasReports: true,
    })
  })

  it("ignores complaints against other authors' reports", async () => {
    const mine = await setup()
    const other = await setup()
    await other.complaint({ listingId: (await other.handheld()).id })
    await mine.handheld()

    expect((await getAuthorReportCounts(db, mine.author.id)).totalReports).toBe(0)
  })
})
