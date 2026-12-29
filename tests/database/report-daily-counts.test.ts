import { afterAll, describe, expect, it } from 'vitest'
import { ReportDailyCountsRepository } from '@/features/reports/daily-counts/server/daily-counts.repository'
import { DAILY_COUNT_DAYS } from '@/features/reports/daily-counts/shared/daily-counts.schemas'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('report-daily-counts')
// No other test has reports this far in the past.
const now = new Date('2001-03-20T15:00:00Z')

afterAll(() => fixtures.cleanup())

describe('reports per day', () => {
  it('counts Handheld and PC Reports by UTC day and leaves out deleted ones', async () => {
    const [catalog, game, device, cpu] = await Promise.all([
      fixtures.createReportCatalog(),
      fixtures.createGame(),
      fixtures.createDevice(),
      fixtures.createCpu(),
    ])
    const handheld = { gameId: game.id, deviceId: device.id }
    const pc = { gameId: game.id, cpuId: cpu.id }
    const otherDevice = await fixtures.createDevice()
    const deletedDevice = await fixtures.createDevice()

    await fixtures.createListing(catalog, handheld, { createdAt: new Date('2001-03-20T00:00:00Z') })
    await fixtures.createPcListing(catalog, pc, { createdAt: new Date('2001-03-20T14:59:00Z') })
    await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: otherDevice.id },
      { createdAt: new Date('2001-03-06T23:59:59Z') },
    )
    await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: deletedDevice.id },
      { createdAt: new Date('2001-03-19T12:00:00Z'), deletedAt: now },
    )

    const days = await new ReportDailyCountsRepository(fixtures.db).lastDays(now)

    expect(days).toHaveLength(DAILY_COUNT_DAYS)
    expect(days[0]).toEqual({ date: '2001-03-07', count: 0 })
    expect(days.at(-2)).toEqual({ date: '2001-03-19', count: 0 })
    expect(days.at(-1)).toEqual({ date: '2001-03-20', count: 2 })
  })
})
