import { beforeEach, expect, it, vi } from 'vitest'
import { reportRatingsCache } from '@/server/utils/cache/instances'
import { ReportRatingsService } from './report-ratings.service'

const countByRating = vi.fn().mockResolvedValue([{ rank: 1, label: 'Perfect', count: 2 }])
const service = new ReportRatingsService({ countByRating })
const deviceId = '00000000-0000-4000-a000-000000000001'

beforeEach(() => {
  reportRatingsCache.clear()
  countByRating.mockClear()
})

it('reads the counts once until the cache is cleared', async () => {
  const first = await service.counts({ deviceId }, false)
  const second = await service.counts({ deviceId }, false)
  expect(second).toEqual(first)
  expect(countByRating).toHaveBeenCalledTimes(1)

  reportRatingsCache.clear()
  await service.counts({ deviceId }, false)
  expect(countByRating).toHaveBeenCalledTimes(2)
})

it('keeps devices, emulators and viewers of adult games apart', async () => {
  await service.counts({}, false)
  await service.counts({ deviceId }, false)
  await service.counts({ emulatorId: deviceId }, false)
  await service.counts({ deviceId }, true)

  expect(countByRating).toHaveBeenCalledTimes(4)
})
