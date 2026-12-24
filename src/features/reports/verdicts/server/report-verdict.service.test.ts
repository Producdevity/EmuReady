import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type z } from 'zod'
import { GetReportVerdictsSchema } from '@/features/reports/verdicts/shared/report-verdict.schemas'
import { prisma } from '@/server/db'
import { invalidateReportVerdictsForGame, reportVerdictCache } from '@/server/utils/cache/instances'
import { type VerdictTally } from './persistence/report-verdict.prisma'
import { ReportVerdictRepository } from './report-verdict.repository'
import { ReportVerdictService } from './report-verdict.service'

vi.mock('@/server/db', () => ({ prisma: {} }))

const gameA = '00000000-0000-4000-a000-000000000001'
const gameB = '00000000-0000-4000-a000-000000000002'
const gameC = '00000000-0000-4000-a000-000000000003'
const deviceId = '00000000-0000-4000-b000-000000000001'
const socId = '00000000-0000-4000-b000-000000000002'
const cpuId = '00000000-0000-4000-b000-000000000003'

// Performance scale ids differ from their ranks, so a mix-up shows.
const PERFECT = { id: 11, rank: 1 }
const PLAYABLE = { id: 13, rank: 3 }
const POOR = { id: 15, rank: 5 }

const EDEN = { id: '00000000-0000-4000-c000-000000000001', name: 'Eden' }
const CITRON = { id: '00000000-0000-4000-c000-000000000002', name: 'Citron' }
const SUMI = { id: '00000000-0000-4000-c000-000000000003', name: 'Sumi' }

function tally(
  gameId: string,
  scope: VerdictTally['scope'],
  performanceId: number,
  count: number,
  latest = '2026-12-01T00:00:00.000Z',
  emulatorId = EDEN.id,
): VerdictTally {
  return { gameId, scope, emulatorId, performanceId, count, latestReportAt: new Date(latest) }
}

function setup() {
  const repository = new ReportVerdictRepository(prisma)
  const handheldTallies = vi.spyOn(repository, 'handheldTallies').mockResolvedValue([])
  const pcTallies = vi.spyOn(repository, 'pcTallies').mockResolvedValue([])
  const deviceSoc = vi.spyOn(repository, 'deviceSoc').mockResolvedValue({ socId })
  vi.spyOn(repository, 'performanceRanks').mockResolvedValue([PERFECT, PLAYABLE, POOR])
  vi.spyOn(repository, 'emulatorNames').mockResolvedValue([EDEN, CITRON, SUMI])
  return {
    service: new ReportVerdictService(repository),
    handheldTallies,
    pcTallies,
    deviceSoc,
  }
}

function input(raw: z.input<typeof GetReportVerdictsSchema>) {
  return GetReportVerdictsSchema.parse(raw)
}

beforeEach(() => {
  reportVerdictCache.clear()
})

describe('ReportVerdictService', () => {
  it('prefers the device, falls back to its SoC, and says when nothing matches', async () => {
    const { service, handheldTallies, deviceSoc } = setup()
    handheldTallies.mockResolvedValue([
      tally(gameA, 'device', PERFECT.id, 1, '2026-11-01T00:00:00.000Z'),
      tally(gameA, 'soc', POOR.id, 9),
      tally(gameB, 'soc', PLAYABLE.id, 2, '2026-10-01T00:00:00.000Z'),
      tally(gameB, 'soc', POOR.id, 1, '2026-10-05T00:00:00.000Z'),
    ])

    const result = await service.verdicts(
      input({ gameIds: [gameA, gameB, gameC], deviceId }),
      false,
    )

    expect(deviceSoc).toHaveBeenCalledWith(deviceId)
    expect(handheldTallies).toHaveBeenCalledWith([gameA, gameB, gameC], { deviceId, socId }, false)
    expect(result.verdicts).toEqual([
      {
        gameId: gameA,
        scope: 'device',
        rank: 1,
        reportCount: 1,
        latestReportAt: new Date('2026-11-01T00:00:00.000Z'),
        bestEmulator: { ...EDEN, rank: 1, reportCount: 1 },
      },
      {
        gameId: gameB,
        scope: 'soc',
        rank: 3,
        reportCount: 3,
        latestReportAt: new Date('2026-10-05T00:00:00.000Z'),
        bestEmulator: { ...EDEN, rank: 3, reportCount: 3 },
      },
      {
        gameId: gameC,
        scope: null,
        rank: null,
        reportCount: 0,
        latestReportAt: null,
        bestEmulator: null,
      },
    ])
  })

  it('gives a tie to the worse rank', async () => {
    const { service, handheldTallies } = setup()
    handheldTallies.mockResolvedValue([
      tally(gameA, 'all', PERFECT.id, 2),
      tally(gameA, 'all', POOR.id, 2),
    ])

    const [verdict] = (await service.verdicts(input({ gameIds: [gameA] }), false)).verdicts

    expect(verdict).toMatchObject({ scope: 'all', rank: 5, reportCount: 4 })
  })

  it('names the emulator with the best rank in the scope, then the one with more reports', async () => {
    const { service, handheldTallies } = setup()
    const on = (
      gameId: string,
      scope: VerdictTally['scope'],
      emulator: { id: string },
      performanceId: number,
      count: number,
    ) => tally(gameId, scope, performanceId, count, undefined, emulator.id)
    handheldTallies.mockResolvedValue([
      on(gameA, 'device', EDEN, POOR.id, 2),
      on(gameA, 'device', CITRON, PERFECT.id, 1),
      on(gameA, 'device', CITRON, POOR.id, 1),
      on(gameA, 'device', SUMI, PLAYABLE.id, 1),
      on(gameA, 'soc', EDEN, PERFECT.id, 9),
      on(gameB, 'soc', SUMI, PLAYABLE.id, 1),
      on(gameB, 'soc', EDEN, PLAYABLE.id, 2),
      on(gameC, 'soc', SUMI, PERFECT.id, 1),
      on(gameC, 'soc', CITRON, PERFECT.id, 1),
    ])

    const { verdicts } = await service.verdicts(
      input({ gameIds: [gameA, gameB, gameC], deviceId }),
      false,
    )

    expect(verdicts.map((verdict) => verdict.bestEmulator)).toEqual([
      { ...SUMI, rank: 3, reportCount: 1 },
      { ...EDEN, rank: 3, reportCount: 2 },
      { ...CITRON, rank: 1, reportCount: 1 },
    ])
  })

  it("prefers a given SoC over the device's own", async () => {
    const { service, handheldTallies } = setup()
    const otherSoc = '00000000-0000-4000-b000-000000000009'

    await service.verdicts(input({ gameIds: [gameA], deviceId, socId: otherSoc }), false)

    expect(handheldTallies).toHaveBeenCalledWith([gameA], { deviceId, socId: otherSoc }, false)
  })

  it.each([{ socId: undefined }, { socId }])(
    'rejects a device that does not exist (socId $socId)',
    async ({ socId: givenSoc }) => {
      const { service, deviceSoc } = setup()
      deviceSoc.mockResolvedValue(null)

      await expect(
        service.verdicts(input({ gameIds: [gameA], deviceId, socId: givenSoc }), false),
      ).rejects.toThrow('Device not found')
    },
  )

  it('reads PC Reports on the CPU', async () => {
    const { service, pcTallies, handheldTallies } = setup()
    pcTallies.mockResolvedValue([tally(gameA, 'cpu', PLAYABLE.id, 4)])

    const result = await service.verdicts(input({ gameIds: [gameA], kind: 'pc', cpuId }), true)

    expect(handheldTallies).not.toHaveBeenCalled()
    expect(pcTallies).toHaveBeenCalledWith([gameA], cpuId, true)
    expect(result.verdicts[0]).toMatchObject({ scope: 'cpu', rank: 3, reportCount: 4 })
  })

  it('answers a repeated game once, in request order', async () => {
    const { service } = setup()

    const result = await service.verdicts(input({ gameIds: [gameB, gameA, gameB] }), false)

    expect(result.verdicts.map((verdict) => verdict.gameId)).toEqual([gameB, gameA])
  })

  it('queries only the games it has not cached, until a report on one changes', async () => {
    const { service, handheldTallies } = setup()
    handheldTallies.mockResolvedValue([tally(gameA, 'all', PERFECT.id, 1)])
    await service.verdicts(input({ gameIds: [gameA] }), false)

    await service.verdicts(input({ gameIds: [gameA, gameB] }), false)
    expect(handheldTallies).toHaveBeenLastCalledWith([gameB], {}, false)

    handheldTallies.mockClear()
    await service.verdicts(input({ gameIds: [gameA, gameB] }), false)
    expect(handheldTallies).not.toHaveBeenCalled()

    invalidateReportVerdictsForGame('handheld', gameA)
    await service.verdicts(input({ gameIds: [gameA, gameB] }), false)
    expect(handheldTallies).toHaveBeenCalledWith([gameA], {}, false)
  })

  it('keeps adult-game audiences and report kinds apart in the cache', async () => {
    const { service, handheldTallies, pcTallies } = setup()
    await service.verdicts(input({ gameIds: [gameA] }), false)
    await service.verdicts(input({ gameIds: [gameA] }), true)
    await service.verdicts(input({ gameIds: [gameA], kind: 'pc' }), false)

    expect(handheldTallies).toHaveBeenCalledTimes(2)
    expect(pcTallies).toHaveBeenCalledTimes(1)
  })
})
