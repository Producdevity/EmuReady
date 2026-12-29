import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma as database } from '@/server/db'
import { mobileGamesRouter } from './games'
import { mobileListingsRouter } from './listings'
import { mobilePcListingsRouter } from './pcListings'

const models = vi.hoisted(() => ({
  listing: { groupBy: vi.fn() },
  pcListing: { groupBy: vi.fn() },
  game: { findMany: vi.fn() },
  device: { findMany: vi.fn() },
  performanceScale: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: models }))

const EMULATOR = '00000000-0000-4000-a000-000000000001'
const GAME = '00000000-0000-4000-a000-000000000002'
const OTHER_GAME = '00000000-0000-4000-a000-000000000003'
const SYSTEM = '00000000-0000-4000-a000-000000000004'
const DEVICE = '00000000-0000-4000-a000-000000000005'
const CHIP = '00000000-0000-4000-a000-000000000006'
const TOO_MANY_IDS = Array.from({ length: 501 }, () => EMULATOR)

// The IDs of the ratings differ from their ranks, so a mix-up shows.
const PERFECT = 11
const POOR = 14

const context = {
  prisma: database,
  headers: new Headers(),
  apiKey: null,
  viewerId: null,
  session: null,
}

function groups({ by }: { by: string[] }) {
  const key = by[0]
  const ids: Record<string, string> = { emulatorId: EMULATOR, gameId: GAME, deviceId: DEVICE }
  return key && ids[key]
    ? [
        {
          _max: { createdAt: new Date() },
          [key]: ids[key],
          performanceId: PERFECT,
          _count: { _all: 3 },
        },
        {
          _max: { createdAt: new Date() },
          [key]: ids[key],
          performanceId: POOR,
          _count: { _all: 1 },
        },
      ]
    : []
}

beforeEach(() => {
  vi.clearAllMocks()
  models.listing.groupBy.mockImplementation(async (query) => groups(query))
  models.pcListing.groupBy.mockImplementation(async (query) => groups(query))
  models.performanceScale.findMany.mockResolvedValue([
    { id: PERFECT, rank: 1, label: 'Perfect' },
    { id: POOR, rank: 4, label: 'Poor' },
  ])
  models.game.findMany.mockResolvedValue([
    { id: GAME, title: 'Game', normalizedTitle: null, systemId: SYSTEM },
    { id: OTHER_GAME, title: 'Game', normalizedTitle: null, systemId: SYSTEM },
  ])
  models.device.findMany.mockResolvedValue([{ id: DEVICE, socId: CHIP }])
})

const COUNTS = [3, 0, 0, 1, 0, 0, 0, 0]

describe('filterCounts', () => {
  it('answers a visitor for every filter of Handheld Reports', async () => {
    const caller = mobileListingsRouter.createCaller(context)

    expect(await caller.filterCounts()).toEqual({
      systems: { [SYSTEM]: COUNTS },
      emulators: { [EMULATOR]: COUNTS },
      devices: { [DEVICE]: COUNTS },
      socs: { [CHIP]: COUNTS },
    })
  })

  it('answers a visitor for every filter of PC Reports', async () => {
    const caller = mobilePcListingsRouter.createCaller(context)

    expect(await caller.filterCounts()).toEqual({
      systems: { [SYSTEM]: COUNTS },
      emulators: { [EMULATOR]: COUNTS },
      gpus: {},
      cpus: {},
      os: {},
    })
  })

  it('counts a game once, for the rating most of its reports give', async () => {
    const caller = mobileGamesRouter.createCaller(context)

    expect(await caller.filterCounts({ deviceId: DEVICE })).toEqual({
      systems: { [SYSTEM]: { total: 2, ratings: [1, 0, 0, 0, 0, 0, 0, 0] } },
    })
  })

  it('refuses more than 500 choices in one filter', async () => {
    await expect(
      mobileListingsRouter.createCaller(context).filterCounts({ emulatorIds: TOO_MANY_IDS }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(
      mobilePcListingsRouter.createCaller(context).filterCounts({ gpuIds: TOO_MANY_IDS }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect(models.listing.groupBy).not.toHaveBeenCalled()
    expect(models.pcListing.groupBy).not.toHaveBeenCalled()
  })
})
