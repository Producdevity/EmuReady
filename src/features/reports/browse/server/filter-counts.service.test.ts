import { describe, expect, it, vi } from 'vitest'
import {
  GetHandheldFilterCountsSchema,
  GetPcFilterCountsSchema,
} from '@/features/reports/browse/shared/filter-counts.schemas'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { PcOs } from '@orm/client'
import { FilterCountsService } from './filter-counts.service'
import { type FilterOptionsService } from './filter-options.service'

vi.mock('@/server/db', () => ({ prisma: {} }))

const VIEWER = { id: null, role: null, permissions: null }
const DEVICE = '00000000-0000-4000-a000-000000000001'
const CHIP = '00000000-0000-4000-a000-000000000002'
const CARD = '00000000-0000-4000-a000-000000000003'
const COUNTS: RatingCounts = [3, 0, 0, 1, 0, 0, 0, 0]

function setup() {
  const ratings = vi.fn<FilterOptionsService['ratings']>().mockResolvedValue([])
  const chipRatings = vi.fn<FilterOptionsService['chipRatings']>().mockResolvedValue(new Map())
  return { service: new FilterCountsService({ ratings, chipRatings }), ratings, chipRatings }
}

describe('FilterCountsService', () => {
  it('adds the chips up from the devices instead of counting the reports twice', async () => {
    const { service, ratings, chipRatings } = setup()
    const devices = new Map([[DEVICE, COUNTS]])
    ratings.mockImplementation(async (_, filters) =>
      filters.map((filter) => (filter === 'deviceIds' ? devices : new Map<string, RatingCounts>())),
    )
    chipRatings.mockResolvedValue(new Map([[CHIP, COUNTS]]))

    const counts = await service.handheld(
      GetHandheldFilterCountsSchema.parse({ deviceIds: [DEVICE], search: ' zelda ' }),
      VIEWER,
    )

    expect(counts).toEqual({
      systems: {},
      emulators: {},
      devices: { [DEVICE]: COUNTS },
      socs: { [CHIP]: COUNTS },
    })
    expect(ratings).toHaveBeenCalledOnce()
    expect(ratings.mock.calls[0]?.[1]).toEqual(['systemIds', 'emulatorIds', 'deviceIds'])
    expect(ratings.mock.calls[0]?.[0]).toMatchObject({
      type: 'handheld',
      deviceIds: [DEVICE],
      search: 'zelda',
      searchTitles: false,
      ratings: [],
    })
    expect(chipRatings).toHaveBeenCalledExactlyOnceWith(devices)
  })

  it('answers PC filters with IDs the PC list accepts', async () => {
    const { service, ratings } = setup()
    ratings.mockImplementation(async (_, filters) =>
      filters.map((filter) => {
        if (filter === 'os') return new Map([[PcOs.LINUX, COUNTS]])
        if (filter !== 'gpuIds') return new Map<string, RatingCounts>()
        return new Map([
          [CARD, COUNTS],
          [INTEGRATED_GRAPHICS_ID, COUNTS],
        ])
      }),
    )

    const counts = await service.pc(
      GetPcFilterCountsSchema.parse({ gpuIds: [CARD], osList: [PcOs.LINUX] }),
      VIEWER,
    )

    expect(counts).toEqual({
      systems: {},
      emulators: {},
      gpus: { [CARD]: COUNTS },
      cpus: {},
      os: { [PcOs.LINUX]: COUNTS },
    })
    expect(ratings.mock.calls[0]?.[0]).toMatchObject({
      type: 'pc',
      gpuIds: [CARD],
      os: [PcOs.LINUX],
    })
  })
})
